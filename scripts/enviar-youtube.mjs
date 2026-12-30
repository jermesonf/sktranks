// Envia os vídeos da pasta do Drive para o YouTube e move para "Publicados"
import { createWriteStream, openAsBlob } from 'node:fs';
import { rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const { YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN, DRIVE_REFRESH_TOKEN, DRIVE_FOLDER_ID, DRIVE_PUBLICADOS_ID } = process.env;
if (![YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN, DRIVE_REFRESH_TOKEN, DRIVE_FOLDER_ID, DRIVE_PUBLICADOS_ID].every(Boolean)) {
  console.log('Envio ao YouTube não configurado.');
  process.exit(0);
}

const DRIVE = 'https://www.googleapis.com/drive/v3/files';
let tokenYoutube, tokenDrive; // o canal (conta de marca) não tem Drive

async function chamar(url, opcoes = {}) {
  const token = url.startsWith(DRIVE) ? tokenDrive : tokenYoutube;
  const r = await fetch(url, { ...opcoes, headers: { Authorization: `Bearer ${token}`, ...opcoes.headers } });
  if (!r.ok) throw new Error(`${url.split('?')[0]}: ${r.status} ${await r.text()}`);
  return r;
}
const json = async (url, opcoes) => (await chamar(url, opcoes)).json();

async function entrar(nome, refreshToken) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: YT_CLIENT_ID, client_secret: YT_CLIENT_SECRET,
      refresh_token: refreshToken, grant_type: 'refresh_token',
    }),
  });
  if (!r.ok) throw new Error(`Login ${nome} falhou: ${await r.text()}`);
  return (await r.json()).access_token;
}

async function enviar(arquivo) {
  const tmp = `/tmp/${arquivo.id}`;
  const download = await chamar(`${DRIVE}/${arquivo.id}?alt=media`);
  await pipeline(Readable.fromWeb(download.body), createWriteStream(tmp));
  const video = await openAsBlob(tmp, { type: arquivo.mimeType });

  // Título: "2026-12-12 Nome". Sem data no nome, usa a data do upload no Drive.
  const nome = arquivo.name.replace(/\.[^.]+$/, '').replace(/[<>]/g, '');
  const titulo = (/^\d{4}-\d{2}-\d{2}/.test(nome) ? nome : `${arquivo.createdTime.slice(0, 10)} ${nome}`).slice(0, 100);

  const inicio = await chamar('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Upload-Content-Type': arquivo.mimeType,
      'X-Upload-Content-Length': String(video.size),
    },
    body: JSON.stringify({
      snippet: { title: titulo, categoryId: '17' }, // 17 = Esportes
      status: { privacyStatus: 'public', selfDeclaredMadeForKids: false },
    }),
  });
  const { id } = await json(inicio.headers.get('location'), { method: 'PUT', body: video });
  await rm(tmp);
  return id;
}

tokenYoutube = await entrar('do YouTube', YT_REFRESH_TOKEN);
tokenDrive = await entrar('do Drive', DRIVE_REFRESH_TOKEN);

// Trava de segurança: não envia para o canal errado
const canal = await json('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true');
const handle = canal.items?.[0]?.snippet.customUrl;
if (handle?.toLowerCase() !== '@sktranks') throw new Error(`Login feito no canal errado: ${handle}`);

const { files } = await json(`${DRIVE}?${new URLSearchParams({
  q: `'${DRIVE_FOLDER_ID}' in parents and mimeType contains 'video/' and trashed = false`,
  fields: 'files(id,name,mimeType,createdTime,appProperties)', pageSize: 20,
})}`);

for (const arquivo of files) {
  try {
    // A marca youtubeId evita enviar duas vezes se a movimentação falhar
    if (!arquivo.appProperties?.youtubeId) {
      const youtubeId = await enviar(arquivo);
      await chamar(`${DRIVE}/${arquivo.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appProperties: { youtubeId } }),
      });
      console.log(`Enviado: ${arquivo.name} (${youtubeId})`);
    }
    await chamar(`${DRIVE}/${arquivo.id}?addParents=${DRIVE_PUBLICADOS_ID}&removeParents=${DRIVE_FOLDER_ID}`, { method: 'PATCH' });
    console.log(`Movido para Publicados: ${arquivo.name}`);
  } catch (e) {
    console.error(`Falhou em ${arquivo.name}: ${e.message}`);
    process.exitCode = 1;
  }
}
