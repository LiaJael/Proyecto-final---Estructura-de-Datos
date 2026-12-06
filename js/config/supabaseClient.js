const SUPABASE_URL = "https://imijjkexkvlpalmmqhcj.supabase.co"; //Pendiente modificar by Lia
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_qbj08I6-SBIphJ5lZRilrA_RVxCZbJ-"; //Pendiente modificar by Lia

if (!window.supabase || typeof window.supabase.createClient !== "function") {
  throw new Error( "No se cargó supabase-js. Verifica que el CDN esté antes de los módulos.");
}

if ( !SUPABASE_URL || SUPABASE_URL.includes("PEGA_AQUI") || !SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY.includes("PEGA_AQUI")) {
  throw new Error( "Configura correctamente la Project URL y la Publishable key.");
}

export const supabase = window.supabase.createClient( SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);