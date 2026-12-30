<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Single-user mode (docs/BUILD_LOG.md "Sign-in turned off"): with SINGLE_USER=true, every API request
 * acts as the one local user, created on first use. Controllers just call $request->user(),
 * so turning sign-in back on means removing this middleware and adding auth:sanctum, nothing else.
 *
 * There is no login protecting the API in this mode: keep it bound to 127.0.0.1.
 */
class ActAsLocalUser
{
    public function handle(Request $request, Closure $next): Response
    {
        if (config('app.single_user') && ! $request->user()) {
            $user = User::query()->oldest('id')->first() ?? User::create([
                'name' => 'Local user',
                'email' => 'local@localhost',
                'password' => Str::random(40), // never used: there is no sign-in in this mode
            ]);
            Auth::setUser($user);
        }

        return $next($request);
    }
}
