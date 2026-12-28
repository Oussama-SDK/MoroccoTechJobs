<?php

namespace App\Services\Matching;

use App\Models\Cv;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Smalot\PdfParser\Config;
use Smalot\PdfParser\Parser;
use Throwable;

/** Gets the text out of an uploaded PDF. */
class CvReader
{
    /** @throws ValidationException when the PDF is missing, damaged, protected or only contains images */
    public function text(Cv $cv): string
    {
        $pdf = $cv->file_path ? Storage::disk('local')->get($cv->file_path) : null;
        if ($pdf === null) {
            $this->fail(__('The PDF of this CV is no longer available. Upload it again.'));
        }

        try {
            $config = new Config;
            $config->setRetainImageContent(false); // photos are useless here and use a lot of memory
            $text = (new Parser([], $config))->parseContent($pdf)->getText();
        } catch (Throwable $e) {
            report($e);
            $this->fail(__('This PDF could not be read. It may be damaged or protected by a password.'));
        }

        if (trim($text) === '') {
            $this->fail(__('No text was found in this PDF. If it is a scan, export the CV as a PDF from your text editor instead.'));
        }

        return $text;
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['cv' => $message]);
    }
}
