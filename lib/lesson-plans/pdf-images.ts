import { readFile, realpath } from "node:fs/promises";
import { join, extname, sep } from "node:path";
import sharp from "sharp";
import type { LessonCard } from "../lessons/types";
import { publicV4PrintSource, selectPrintImage } from "@/lib/pdf/print-image";

const MAX_BYTES=12*1024*1024;
const raster=new Set(["jpeg","png","webp","gif","avif"]);

async function localImage(raw:string) {
  if(!raw.startsWith("/resources/") || /[?#\\]/.test(raw)) return null;
  const root=await realpath(join(process.cwd(),"public","resources"));
  const file=await realpath(join(process.cwd(),"public",raw)).catch(()=>null);
  if(!file || !file.startsWith(root+sep) || ![".png",".jpg",".jpeg",".webp"].includes(extname(file).toLowerCase())) return null;
  return readFile(file);
}

async function publicImage(raw:string) {
  const configured=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(!configured) return null;
  let url:URL;
  try { url=new URL(raw); } catch { return null; }
  if(url.origin!==new URL(configured).origin || url.search || url.hash ||
    !url.pathname.startsWith("/storage/v1/object/public/vocab-images/")) return null;
  // Only the configured public vocabulary bucket is accepted.
  const path=decodeURIComponent(url.pathname.slice("/storage/v1/object/public/vocab-images/".length));
  if(!path || path.split("/").some(p=>p===".." || p===".")) return null;
  const {getSupabaseAdmin}=await import("@/lib/server/supabase-admin");
  const storage=getSupabaseAdmin().storage.from("vocab-images");
  const {data,error}=await storage.download(path);
  if(error || !data || data.size>MAX_BYTES) return null;
  let bytes=Buffer.from(await data.arrayBuffer());
  const info=await sharp(bytes,{limitInputPixels:40_000_000}).metadata();
  if(info.width && info.height) {
    const source=publicV4PrintSource(raw);
    const chosen=selectPrintImage(source,{width:90,height:75},{width:info.width,height:info.height},"contain");
    if(chosen!==raw) {
      const candidate=new URL(chosen);
      const variant=decodeURIComponent(candidate.pathname.slice("/storage/v1/object/public/vocab-images/".length));
      const result=await storage.download(variant);
      if(!result.error && result.data && result.data.size<=MAX_BYTES) bytes=Buffer.from(await result.data.arrayBuffer());
    }
  }
  return bytes;
}

export async function lessonPrintImages(cards:LessonCard[],userId?:string|null):Promise<Map<string,string>> {
  const result=new Map<string,string>();
  // Bound storage requests and image decoding for large sets.
  for(let offset=0;offset<cards.length;offset+=5) {
    await Promise.all(cards.slice(offset,offset+5).map(async card=>{
      try {
        let bytes:Buffer|null=null;
        if(card.creator_image_id) {
          const {canUserAccessCreatorImage,getCreatorImageRecord}=await import("@/lib/creator/server");
          const {getSupabaseAdmin}=await import("@/lib/server/supabase-admin");
          if(!await canUserAccessCreatorImage(card.creator_image_id,userId)) return;
          const record=await getCreatorImageRecord(card.creator_image_id);
          if(!record || record.size_bytes>MAX_BYTES) return;
          const {data,error}=await getSupabaseAdmin().storage.from("creator-images").download(record.storage_path);
          if(error || !data || data.size>MAX_BYTES) return;
          bytes=Buffer.from(await data.arrayBuffer());
        } else {
          const raw=String(card.image ?? card.back ?? "");
          bytes=raw.startsWith("/") ? await localImage(raw) : await publicImage(raw);
        }
        if(!bytes || bytes.length>MAX_BYTES) return;
        const image=sharp(bytes,{limitInputPixels:40_000_000});
        const info=await image.metadata();
        if(!info.format || !raster.has(info.format)) return;
        const png=await image.rotate().resize(320,260,{fit:"inside",withoutEnlargement:true}).png().toBuffer();
        result.set(card.id,"data:image/png;base64,"+png.toString("base64"));
      } catch {
        // Unavailable or unauthorized artwork is represented by its label.
      }
    }));
  }
  return result;
}
