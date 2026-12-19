// Configuração pública do Supabase (apenas front-end / GitHub Pages).
// Substitua SUPABASE_ANON_KEY pela chave pública "anon" do painel do Supabase
// (Project Settings -> API -> Project API keys -> anon / public).
// Nunca coloque a service_role key neste repositório.

export const SUPABASE_URL = "https://paerpofwmlgeiqjwltmf.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_KUjxAXD0MYkKl4d_g-Em6lg__DJkQUGe";

// Botão "Continuar com Google". O Client ID/Secret fica SÓ no painel do Supabase (Auth → Providers → Google), nunca aqui.
export const ENABLE_GOOGLE_LOGIN = true;

// Bucket padrão do Supabase Storage usado quando storage_path não informar o bucket.
export const STORAGE_BUCKET = "conteudos";

// Domínio público usado como destino de confirmação de e-mail, OAuth e recuperação de senha.
export const SITE_URL = "https://convertendocrente.com.br";
