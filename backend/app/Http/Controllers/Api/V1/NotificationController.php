<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Models\NotificationSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** In-app notifications and their preferences (blueprint §9). */
class NotificationController extends Controller
{
    /** GET /notifications */
    public function index(Request $request): AnonymousResourceCollection
    {
        return NotificationResource::collection(
            $request->user()->appNotifications()->orderByDesc('created_at')->orderByDesc('id')->limit(100)->get(),
        );
    }

    /** PATCH /notifications/{id}/read */
    public function read(Request $request, int $id): Response
    {
        $notification = $request->user()->appNotifications()->findOrFail($id);
        $notification->update(['read_at' => $notification->read_at ?? now()]);

        return response()->noContent();
    }

    /** POST /notifications/read-all */
    public function readAll(Request $request): Response
    {
        $request->user()->appNotifications()->whereNull('read_at')->update(['read_at' => now()]);

        return response()->noContent();
    }

    /** GET /notification-settings */
    public function settings(Request $request): JsonResponse
    {
        return $this->settingsResponse($request->user()->notificationSetting()->first() ?? new NotificationSetting);
    }

    /** PATCH /notification-settings */
    public function updateSettings(Request $request): JsonResponse
    {
        $changes = $request->validate([
            'email_enabled' => ['sometimes', 'boolean'],
            'frequency' => ['sometimes', Rule::in(NotificationSetting::FREQUENCIES)],
            'min_match_score' => ['sometimes', 'integer', 'between:0,100'],
            'notify_on_collection_failure' => ['sometimes', 'boolean'],
        ]);

        return $this->settingsResponse($request->user()->notificationSetting()->updateOrCreate([], $changes));
    }

    private function settingsResponse(NotificationSetting $settings): JsonResponse
    {
        return response()->json(['data' => $settings->only($settings->getFillable())]);
    }
}
