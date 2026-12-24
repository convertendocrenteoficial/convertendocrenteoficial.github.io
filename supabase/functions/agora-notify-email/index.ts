// E-mails da Ágora (Resend). Chamada só pelo banco (cabeçalho x-agora-secret).
// O corpo traz apenas o tipo e o id: destinatários e regras saem do banco.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SITE = "https://convertendocrente.com.br/agora.html";

const TEXTOS: Record<string, { assunto: string; frase: string }> = {
  fio: { assunto: "Puxaram um fio com você na Ágora", frase: "Alguém puxou um fio com você. A mensagem está esperando na Caixa de Sinais." },
  afinidade: { assunto: "Afinidade mútua na Ágora", frase: "A afinidade foi dos dois lados. Os contatos liberados para isso já podem ser vistos." },
  pares: { assunto: "Seus Pares da Semana na Ágora", frase: "Os seus pares desta semana estão prontos." },
};

const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

function html(frase: string): string {
  return `<div style="background:#0d0c0b;padding:32px 20px;font-family:Arial,sans-serif">
  <div style="max-width:440px;margin:0 auto">
    <p style="color:#d99a3d;font-size:13px;letter-spacing:2px;margin:0 0 20px">ÁGORA</p>
    <p style="color:#ece7df;font-size:17px;line-height:1.5;margin:0 0 28px">${frase}</p>
    <a href="${SITE}" style="background:#d99a3d;color:#0d0c0b;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Abrir a Ágora</a>
    <p style="color:#8a847b;font-size:12px;margin:32px 0 0">Você recebeu este aviso porque tem um card na Ágora.</p>
  </div>
</div>`;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return responder({ erro: "use POST" }, 405);

  const segredo = Deno.env.get("AGORA_EMAIL_SECRET");
  if (!segredo) {
    console.log("agora-notify-email: AGORA_EMAIL_SECRET não configurado");
    return responder({ skipped: true });
  }
  if (req.headers.get("x-agora-secret") !== segredo) return responder({ erro: "não autorizado" }, 401);

  const chaveResend = Deno.env.get("RESEND_API_KEY");
  if (!chaveResend) {
    console.log("agora-notify-email: RESEND_API_KEY não configurada");
    return responder({ skipped: true });
  }
  const remetente = Deno.env.get("AGORA_EMAIL_FROM") ?? "Ágora <agora@convertendocrente.com.br>";

  try {
    const { tipo, id } = await req.json().catch(() => ({}));
    const texto = Object.hasOwn(TEXTOS, tipo) ? TEXTOS[tipo] : null;
    if (!texto || (tipo !== "pares" && typeof id !== "string")) return responder({ erro: "pedido inválido" }, 400);

    const banco = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: destinos, error } = await banco.rpc("agora_email_destinos", { p_tipo: tipo, p_id: id ?? null });
    if (error) throw error;

    let enviados = 0;
    for (const d of destinos ?? []) {
      const registro = { tipo, chave: d.chave, user_id: d.user_id };
      // reserva antes de enviar: chave repetida = já foi
      const { error: repetido } = await banco.from("agora_emails_enviados").insert(registro);
      if (repetido) continue;
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${chaveResend}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: remetente, to: [d.email], subject: texto.assunto, html: html(texto.frase) }),
      });
      if (r.ok) {
        enviados++;
      } else {
        console.log(`agora-notify-email: Resend respondeu ${r.status}`);
        await banco.from("agora_emails_enviados").delete().match(registro); // permite tentar de novo
      }
      await new Promise((ok) => setTimeout(ok, 600)); // limite de envios por segundo do Resend
    }
    return responder({ enviados });
  } catch (e) {
    console.error("agora-notify-email:", e);
    return responder({ erro: "falha ao enviar" }, 500);
  }
});
