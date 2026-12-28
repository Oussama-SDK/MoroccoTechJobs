<?php

namespace App\Http\Requests;

use App\Models\Source;
use App\Support\PublicUrl;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * POST /sources and PATCH /sources/{source}. PATCH may send only what changed.
 * Built-in sources keep their name and connector: the code that reads them is specific to the site.
 */
class SourceRequest extends FormRequest
{
    /** How a user-added site is collected => its connector type. */
    private const CONNECTORS = ['jsonld' => 'HTML', 'rss' => 'RSS', 'search_link' => 'EXTERNAL'];

    /** A site the user added is checked as a whole, so fill in what the request leaves out. */
    protected function prepareForValidation(): void
    {
        $source = $this->source();
        if ($source?->is_custom) {
            $this->merge([
                ...$source->only(['name', 'base_url', 'collection_interval', 'is_enabled']),
                ...$this->only(['name', 'base_url', 'collection_interval', 'is_enabled']),
                'configuration' => [...($source->configuration ?? []), ...(array) $this->input('configuration', [])],
            ]);
        }
    }

    public function rules(): array
    {
        $builtIn = $this->isBuiltIn();
        $presence = $builtIn ? 'sometimes' : 'required';
        $searchLink = $builtIn
            ? $this->source()->connector_type === 'EXTERNAL'
            : $this->input('configuration.method') === 'search_link';

        return [
            'name' => $builtIn ? ['exclude'] : ['required', 'string', 'max:60'],
            'base_url' => [$presence, 'string', 'max:2000', $this->publicUrl(), $this->newSite()],
            'is_enabled' => [$presence, 'boolean'],
            'collection_interval' => [$presence, 'integer', 'min:60', 'max:43200'],
            'configuration' => [$presence, 'array'],
            'configuration.method' => $builtIn ? ['exclude'] : ['required', Rule::in(array_keys(self::CONNECTORS))],
            'configuration.start_url' => $searchLink ? ['exclude'] : [$builtIn ? 'nullable' : 'required', 'string', 'max:2000', $this->publicUrl()],
            'configuration.search_url_template' => $searchLink
                ? [$builtIn ? 'sometimes' : 'required', 'string', 'max:2000', $this->searchTemplate()]
                : ['exclude'],
        ];
    }

    public function messages(): array
    {
        $address = __('Enter a full web address, starting with https://.');

        return [
            'name.required' => __('Give the site a name.'),
            'name.max' => __('Keep the name under 60 characters.'),
            'base_url.required' => $address,
            'base_url.string' => $address,
            'collection_interval.min' => __('Collect at most once an hour, to respect the site’s rate limits.'),
            'configuration.method.required' => __('Choose how the site is collected.'),
            'configuration.method.in' => __('Choose how the site is collected.'),
            'configuration.start_url.required' => $address,
            'configuration.search_url_template.required' => __('The search link needs {keyword} or {city}.'),
            'configuration.search_url_template.string' => __('The search link needs {keyword} or {city}.'),
        ];
    }

    /** What to store. Only known settings are kept in `configuration`. */
    public function fields(): array
    {
        $fields = $this->validated();
        $old = $this->source()?->configuration ?? [];
        $new = $fields['configuration'] ?? [];

        if ($this->isBuiltIn()) {
            if ($this->has('configuration')) {
                $fields['configuration'] = $this->source()->connector_type === 'EXTERNAL'
                    ? [...$old, ...$new]
                    : array_filter([...$old, 'start_url' => $new['start_url'] ?? null]); // empty = start from the website address
            }

            return $fields;
        }

        $fields['connector_type'] = self::CONNECTORS[$new['method']];
        if ($new['method'] !== 'search_link') {
            // The dialog only lets the user continue after confirming the site's terms allow collection.
            $new['terms_confirmed_at'] = $old['terms_confirmed_at'] ?? now()->toIso8601ZuluString();
        }
        $fields['configuration'] = $new;

        return $fields;
    }

    private function source(): ?Source
    {
        return $this->route('source');
    }

    private function isBuiltIn(): bool
    {
        return $this->source() !== null && ! $this->source()->is_custom;
    }

    private function publicUrl(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) {
            if ($problem = PublicUrl::problem($value)) {
                $fail($problem);
            }
        };
    }

    private function newSite(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) {
            $host = PublicUrl::host($value);
            $taken = Source::query()->whereKeyNot($this->source()?->id)->pluck('base_url')
                ->contains(fn (string $url) => PublicUrl::host($url) === $host);
            if ($taken) {
                $fail(__('This site is already in your sources.'));
            }
        };
    }

    private function searchTemplate(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) {
            $filled = str_replace(['{keyword}', '{city}'], 'x', $value);
            if ($filled === $value) {
                $fail(__('The search link needs {keyword} or {city}.'));
            } elseif ($problem = PublicUrl::problem($filled)) {
                $fail($problem);
            }
        };
    }
}
