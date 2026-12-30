// Roda no GitHub Actions: junta YouTube + Google Drive em site/data/videos.json
import { writeFile } from 'node:fs/promises';
const { API_KEY, DRIVE_FOLDER_ID } = process.env;

async function api(url, params) {
  const r = await fetch(`${url}?${new URLSearchParams({ ...params, key: API_KEY })}`);
  if (!r.ok) throw new Error(`${url}: ${r.status} ${await r.text()}`);
  return r.json();
}

async function youtube() {
  const base = 'https://www.googleapis.com/youtube/v3';
  const canal = await api(`${base}/channels`, { part: 'contentDetails', forHandle: 'sktranks' });
  const playlistId = canal.items[0].contentDetails.relatedPlaylists.uploads;
  const lista = [];
  let pageToken = '';
  do {
    const p = await api(`${base}/playlistItems`, { part: 'snippet,contentDetails', playlistId, maxResults: 50, pageToken });
    for (const { snippet, contentDetails } of p.items) {
      if (!contentDetails.videoPublishedAt) continue; // privado ou apagado
      const id = contentDetails.videoId;
      lista.push({
        titulo: snippet.title,
        data: contentDetails.videoPublishedAt,
        capa: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        player: `https://www.youtube.com/embed/${id}?autoplay=1`,
      });
    }
    pageToken = p.nextPageToken || '';
  } while (pageToken);
  return lista;
}

async function drive() {
  const lista = [];
  let pageToken = '';
  do {
    const p = await api('https://www.googleapis.com/drive/v3/files', {
      q: `'${DRIVE_FOLDER_ID}' in parents and mimeType contains 'video/' and trashed = false`,
      fields: 'nextPageToken,files(id,name,createdTime)', pageSize: 100, pageToken,
    });
    for (const f of p.files) {
      // Nome ideal: "2026-12-12 Nome do vídeo.mp4". Sem data, usa a data do upload.
      const nome = f.name.replace(/\.[^.]+$/, '');
      const m = nome.match(/^(\d{4}-\d{2}-\d{2})[\s_-]*(.*)$/);
      lista.push({
        titulo: (m ? m[2] : nome) || 'Sem título',
        data: m ? `${m[1]}T12:00:00Z` : f.createdTime,
        capa: `https://drive.google.com/thumbnail?id=${f.id}&sz=w640`,
        player: `https://drive.google.com/file/d/${f.id}/preview`,
      });
    }
    pageToken = p.nextPageToken || '';
  } while (pageToken);
  return lista;
}

if (!API_KEY) {
  console.log('Sem API_KEY: publicando sem atualizar os vídeos.');
} else {
  const videos = [...await youtube(), ...(DRIVE_FOLDER_ID ? await drive() : [])];
  videos.sort((a, b) => new Date(b.data) - new Date(a.data));
  await writeFile('site/data/videos.json', JSON.stringify(videos, null, 2));
  console.log(`${videos.length} vídeos.`);
}
