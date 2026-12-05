import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const hex = (b: Uint8Array) => [...b].map(x => x.toString(16).padStart(2,"0")).join("");
const randomToken = (n=32) => {
  const b = new Uint8Array(n); crypto.getRandomValues(b); return hex(b);
};
const sha256 = async (s: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return hex(new Uint8Array(digest));
};
const safeName = (s: string) => s.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,90);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({error:"Método no permitido"},405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(url, service, { auth: { persistSession:false } });

  try {
    const body = await req.json();
    const action = body.action;

    if (action === "create") {
      const m = body.memory ?? {};
      const files = Array.isArray(body.files) ? body.files : [];
      if (!m.recipient?.trim() || !m.message?.trim()) return json({error:"Completa el nombre y la dedicatoria."},400);
      if (files.length > 14) return json({error:"Demasiados archivos."},400);
      const slug = crypto.randomUUID().replaceAll("-","").slice(0,20);
      const editToken = randomToken(32);
      const { error: insertError } = await supabase.from("memories").insert({
        slug, edit_token_hash: await sha256(editToken),
        recipient:m.recipient, sender:m.sender ?? "", title:m.title ?? "",
        welcome:m.welcome ?? "", theme:m.theme ?? "romantico",
        song_url:m.song_url ?? "", message:m.message, signature:m.signature ?? "",
        status:"draft", media:[]
      });
      if (insertError) throw insertError;
      const uploads = [];
      for (const f of files) {
        const type = String(f.type || "");
        const size = Number(f.size || 0);
        const isImage = ["image/jpeg","image/png","image/webp"].includes(type);
        const isVideo = ["video/mp4","video/webm"].includes(type);
        if ((!isImage && !isVideo) || size <= 0 || size > (isVideo ? 40 : 8)*1024*1024) {
          await supabase.from("memories").delete().eq("slug",slug);
          return json({error:"Tipo o tamaño de archivo no permitido."},400);
        }
        const path = `${slug}/${crypto.randomUUID()}-${safeName(f.name || "archivo")}`;
        const { data, error } = await supabase.storage.from("zaria-media").createSignedUploadUrl(path);
        if (error) throw error;
        uploads.push({path:data.path,token:data.token});
      }
      return json({slug,edit_token:editToken,uploads});
    }

    if (action === "update" || action === "publish" || action === "edit_get" || action === "sign_uploads") {
      const slug = String(body.slug || "");
      const token = String(body.edit_token || "");
      if (!slug || !token) return json({error:"Falta el enlace de edición."},400);
      const { data:m, error } = await supabase.from("memories").select("*").eq("slug",slug).maybeSingle();
      if (error || !m || m.edit_token_hash !== await sha256(token)) return json({error:"Enlace de edición inválido o vencido."},403);

      if (action === "edit_get") {
        const media = [];
        for (const item of (m.media || [])) {
          const { data } = await supabase.storage.from("zaria-media").createSignedUrl(item.path, 3600);
          if (data?.signedUrl) media.push({...item,url:data.signedUrl});
        }
        return json({memory:m,media});
      }
      if (action === "sign_uploads") {
        const files = Array.isArray(body.files) ? body.files : [];
        if (files.length > 14) return json({error:"Demasiados archivos."},400);
        const uploads = [];
        for (const f of files) {
          const type = String(f.type || "");
          const size = Number(f.size || 0);
          const isImage = ["image/jpeg","image/png","image/webp"].includes(type);
          const isVideo = ["video/mp4","video/webm"].includes(type);
          if ((!isImage && !isVideo) || size <= 0 || size > (isVideo ? 40 : 8)*1024*1024) return json({error:"Tipo o tamaño de archivo no permitido."},400);
          const path = `${slug}/${crypto.randomUUID()}-${safeName(f.name || "archivo")}`;
          const { data, error } = await supabase.storage.from("zaria-media").createSignedUploadUrl(path);
          if (error) throw error;
          uploads.push({path:data.path,token:data.token});
        }
        return json({uploads});
      }
      if (action === "publish") {
        const { error: e } = await supabase.from("memories").update({status:"published",updated_at:new Date().toISOString()}).eq("slug",slug);
        if (e) throw e;
        return json({ok:true});
      }
      const next = body.memory ?? {};
      const media = Array.isArray(body.media) ? body.media : [];
      const { error:e } = await supabase.from("memories").update({
        recipient:next.recipient, sender:next.sender ?? "", title:next.title ?? "",
        welcome:next.welcome ?? "", theme:next.theme ?? "romantico",
        song_url:next.song_url ?? "", message:next.message, signature:next.signature ?? "",
        media, updated_at:new Date().toISOString()
      }).eq("slug",slug);
      if (e) throw e;
      return json({ok:true});
    }

    if (action === "get") {
      const slug = String(body.slug || "");
      const { data:m, error } = await supabase.from("memories").select("*").eq("slug",slug).eq("status","published").maybeSingle();
      if (error || !m) return json({error:"No encontramos este recuerdo. Verifica el QR o consulta con ZARIA."},404);
      const media = [];
      for (const item of (m.media || [])) {
        const { data, error:se } = await supabase.storage.from("zaria-media").createSignedUrl(item.path, 3600);
        if (!se && data?.signedUrl) media.push({...item,url:data.signedUrl});
      }
      const { edit_token_hash, ...safeMemory } = m;
      return json({memory:safeMemory,media});
    }
    return json({error:"Acción no reconocida."},400);
  } catch (e) {
    console.error(e);
    return json({error:"Ocurrió un error al procesar la solicitud. Revisa la configuración de Supabase."},500);
  }
});
