import { AppError } from '../utils/AppError.js';

/**
 * Data access for the profiles table. Every function takes a Supabase client
 * that carries the caller's token (createUserClient) - never the service-role
 * client - so Row Level Security enforces that a user reads only their row.
 */
const PROFILE_COLUMNS = 'id, full_name, email, avatar_url, created_at, updated_at';

function toProfile(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name ?? null,
    email: row.email ?? null,
    avatarUrl: row.avatar_url ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

export const profilesRepository = {
  async findById(client, id) {
    const { data, error } = await client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', id)
      .maybeSingle();

    if (error) throw new AppError('Could not load the profile', 500, 'DATABASE_ERROR');
    return toProfile(data);
  },

  async updateById(client, id, patch) {
    const changes = {};
    if (patch.fullName !== undefined) changes.full_name = patch.fullName;
    if (patch.avatarUrl !== undefined) changes.avatar_url = patch.avatarUrl;

    if (Object.keys(changes).length === 0) return profilesRepository.findById(client, id);

    const { data, error } = await client
      .from('profiles')
      .update(changes)
      .eq('id', id)
      .select(PROFILE_COLUMNS)
      .maybeSingle();

    if (error) throw new AppError('Could not update the profile', 500, 'DATABASE_ERROR');
    return toProfile(data);
  },
};
