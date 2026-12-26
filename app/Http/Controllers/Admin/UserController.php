<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', User::class);

        $data = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'role_id' => ['nullable', 'integer'],
            'is_active' => ['nullable', 'string', 'in:true,false,1,0'],
            'with_trashed' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = User::query()->with('role:id,name,slug');

        if ($request->boolean('with_trashed', true)) {
            $query->withTrashed();
        }

        if ($term = trim((string) ($data['q'] ?? ''))) {
            $query->where(function ($b) use ($term) {
                $b->where('name', 'like', "%{$term}%")
                    ->orWhere('email', 'like', "%{$term}%");
            });
        }

        if (! empty($data['role_id'])) {
            $query->where('role_id', $data['role_id']);
        }

        if (isset($data['is_active']) && $data['is_active'] !== '') {
            $query->where('is_active', filter_var($data['is_active'], FILTER_VALIDATE_BOOLEAN));
        }

        $users = $query->latest()->paginate($data['per_page'] ?? 15);

        return UserResource::collection($users)->response();
    }

    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $this->authorize('update', $user);

        $data = $request->validated();

        if ($user->is($request->user()) && array_key_exists('role_id', $data) && (int) $data['role_id'] !== (int) $user->role_id) {
            return response()->json(['message' => 'You cannot change your own role.'], 422);
        }

        if ($user->is($request->user()) && array_key_exists('is_active', $data) && ! $data['is_active']) {
            return response()->json(['message' => 'You cannot deactivate your own account.'], 422);
        }

        $user->update($data);

        return (new UserResource($user->fresh()->load('role:id,name,slug')))->response();
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        $this->authorize('delete', $user);

        $user->tokens()->delete();
        $user->delete();

        return response()->json([], 204);
    }

    public function restore(Request $request, string $id): JsonResponse
    {
        $this->authorize('viewAny', User::class);

        $user = User::onlyTrashed()->findOrFail($id);
        $user->restore();

        return (new UserResource($user->load('role:id,name,slug')))->response();
    }

    public function roles(): JsonResponse
    {
        $this->authorize('viewAny', User::class);

        return response()->json([
            'data' => Role::orderBy('name')->get(['id', 'name', 'slug']),
        ]);
    }
}
