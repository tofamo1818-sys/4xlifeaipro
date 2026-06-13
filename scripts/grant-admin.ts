import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function main() {
  const { data, error } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (error) { console.error(error); process.exit(1); }
  const user = data.users.find((u: any) => u.email?.toLowerCase() === 'tofamo1818@gmail.com');
  if (!user) { console.log('User not found'); process.exit(1); }
  console.log('Found user:', user.id);
  
  const { error: iErr } = await supabase
    .from('user_roles')
    .insert({ user_id: user.id, role: 'admin' })
    .select()
    .single();
  if (iErr) { console.error('Insert error:', iErr); process.exit(1); }
  console.log('Admin role granted successfully');
}
main();
