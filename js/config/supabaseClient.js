const SUPABASE_URL = "https://imijjkexkvlpalmmqhcj.supabase.co"; //Pendiente modificar by Lia
//https://imijjkexkvlpalmmqhcj.supabase.co
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_qbj08I6-SBIphJ5lZRilrA_RVxCZbJ-"; //Pendiente modificar by Lia
//sb_publishable_qbj08I6-SBIphJ5lZRilrA_RVxCZbJ-

if (!window.supabase || typeof window.supabase.createClient !== "function") {
  throw new Error( "No se cargó supabase-js. Verifica que el CDN esté antes de los módulos.");
}

if ( SUPABASE_URL === "https://imijjkexkvlpalmmqhcj.supabase.co" || SUPABASE_PUBLISHABLE_KEY === "sb_publishable_qbj08I6-SBIphJ5lZRilrA_RVxCZbJ-") {
  throw new Error( "Configura correctamenta la Project URL y la publishable key.");
}

export const supabase = window.supabase.createClient( SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);