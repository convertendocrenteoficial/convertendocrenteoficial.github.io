// Fotos da Ágora: compressão no aparelho, envio, leitura e limpeza no bucket privado "agora-media".
// Quem pode ler ou apagar cada arquivo é decidido pelo banco (supabase/migrations/20261225120000_agora_fotos.sql).
// A foto é baixada com o login de quem está vendo: não existe link que funcione fora do app.
// No modo "Ver como membro novo", nada é enviado: a foto vive só na memória desta aba.

import { getClient, getState } from "./auth.js";
import { modoMembroNovo } from "./modo-membro-novo.js";

const BALDE = "agora-media";
const LIMITE = 1024 * 1024; // o mesmo do bucket
const RECEITAS = { a: { lado: 400, quadrado: true, qualidade: 0.82 }, g: { lado: 1080, quadrado: false, qualidade: 0.8 } }; // perfil e galeria
const EXTENSOES = { "image/webp": "webp", "image/jpeg": "jpg" };
const balde = () => getClient().storage.from(BALDE);

const virarBlob = (tela, tipo, qualidade) => new Promise((ok) => tela.toBlob(ok, tipo, qualidade));

/** Reduz a foto no próprio aparelho. Redesenhar também descarta os dados escondidos no arquivo, como o local onde foi tirada. */
export async function comprimir(arquivo, tipo) {
  if (!/^image\//.test(arquivo.type) || /svg/.test(arquivo.type)) throw new Error("foto_tipo");
  const { lado, quadrado, qualidade } = RECEITAS[tipo];
  const origem = URL.createObjectURL(arquivo);
  const tela = document.createElement("canvas");
  try {
    const img = new Image();
    img.src = origem;
    await img.decode();
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) throw new Error("foto_corrompida");
    const corte = Math.min(w, h);
    const escala = Math.min(1, lado / Math.max(w, h));
    tela.width = quadrado ? lado : Math.max(1, Math.round(w * escala));
    tela.height = quadrado ? lado : Math.max(1, Math.round(h * escala));
    const c = tela.getContext("2d");
    c.imageSmoothingQuality = "high";
    c.fillStyle = "#101728"; // fundo para PNG transparente
    c.fillRect(0, 0, tela.width, tela.height);
    if (quadrado) c.drawImage(img, (w - corte) / 2, (h - corte) / 2, corte, corte, 0, 0, lado, lado);
    else c.drawImage(img, 0, 0, tela.width, tela.height);
    // O Safari não grava WebP e devolve PNG no lugar: aí vai JPEG.
    let blob = await virarBlob(tela, "image/webp", qualidade);
    for (let q = qualidade; !blob || !EXTENSOES[blob.type] || blob.size > LIMITE; q -= 0.2) {
      if (q < 0.3) throw new Error("foto_corrompida");
      blob = await virarBlob(tela, "image/jpeg", q);
    }
    return blob;
  } catch (_) {
    throw new Error("foto_corrompida");
  } finally {
    URL.revokeObjectURL(origem);
    tela.width = tela.height = 0; // devolve a memória logo: o iPhone tem pouca para canvas
  }
}

/** Envia e devolve o caminho guardado no banco. */
export async function enviar(blob, tipo) {
  if (modoMembroNovo()) return URL.createObjectURL(blob);
  const caminho = `${getState().user.id}/${tipo}-${crypto.randomUUID()}.${EXTENSOES[blob.type]}`;
  const { error } = await balde().upload(caminho, blob, { contentType: blob.type, cacheControl: "3600", upsert: false });
  if (error) throw new Error("foto_envio");
  prontas.set(caminho, Promise.resolve(URL.createObjectURL(blob))); // não baixa de novo o que acabou de sair daqui
  return caminho;
}

/** Apaga arquivos. Falha se algum ficar para trás. */
export async function apagarArquivos(caminhos) {
  const lista = caminhos.filter((c) => c && !ehDireto(c));
  if (!lista.length || modoMembroNovo()) return;
  const { data, error } = await balde().remove(lista);
  if (error || (data?.length ?? 0) < lista.length) throw new Error("foto_apagar");
}

/** Apaga todas as fotos da pessoa (usado em "Apagar meu card"). */
export async function apagarTodas() {
  if (modoMembroNovo()) return;
  const pasta = getState().user.id;
  const { data, error } = await balde().list(pasta, { limit: 100 });
  if (error) throw new Error("foto_apagar");
  await apagarArquivos(data.map((f) => `${pasta}/${f.name}`));
}

const prontas = new Map(); // caminho -> promessa do endereço local
/** Libera a memória das fotos de galeria quando a folha fecha (a foto de perfil continua, por estar na lista). */
export function soltarFotos() {
  for (const [caminho, endereco] of prontas) {
    if (!caminho.includes("/g-")) continue;
    prontas.delete(caminho);
    endereco.then((u) => URL.revokeObjectURL(u), () => {});
  }
}
const ehDireto = (c) => /^(https:\/\/|blob:|data:image\/)/i.test(c);

/** Endereço que um <img> consegue abrir: foto da conta (https), prévia, ou arquivo do bucket baixado com o login. */
export function enderecoDaFoto(caminho) {
  if (ehDireto(caminho)) return Promise.resolve(caminho);
  if (!prontas.has(caminho)) {
    const busca = balde().download(caminho).then(({ data, error }) => {
      if (error) throw error;
      return URL.createObjectURL(data);
    });
    busca.catch(() => prontas.delete(caminho));
    prontas.set(caminho, busca);
  }
  return prontas.get(caminho);
}
