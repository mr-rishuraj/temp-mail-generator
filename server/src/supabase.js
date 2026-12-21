import {createClient} from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseKey || !supabaseUrl){
    throw new Error("Missing Supabase URL or key in .env");
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
    auth : {
        persistSession: false, 
        autoRefreshToken: false,
    }
})