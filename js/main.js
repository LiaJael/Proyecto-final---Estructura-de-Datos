import { supabase } from "./config/supabaseClient.js";

async function probarConexion() {

  const { data, error } = await supabase.from("categories").select("id, name, category_type").order("name");

  if (error) {
    console.error("Error de Supabase:", error.message);
    return;
  }

  console.log("¡Conexión correcta!");
  console.table(data);
}

probarConexion();