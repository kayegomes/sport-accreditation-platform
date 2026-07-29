import * as db from './db';
import { ENV } from './_core/env';
import { Resend } from 'resend';

/**
 * Email notification service using Resend
 */

interface EmailParams {
  to: string;
  toName?: string;
  subject: string;
  body: string;
  htmlBody?: string;
  eventId?: number;
  notificationType: string;
}

function getResend(): Resend | null {
  if (!ENV.resendApiKey) return null;
  return new Resend(ENV.resendApiKey);
}

const FROM_EMAIL = 'credenciamento@esporteglobo.site';
const FROM_NAME = 'Esporte Globo Credenciamento';

/**
 * Send email notification
 */
export async function sendEmail(params: EmailParams): Promise<boolean> {
  try {
    // Create notification record in DB
    await db.createNotification({
      eventId: params.eventId,
      recipientEmail: params.to,
      recipientName: params.toName,
      subject: params.subject,
      body: params.body,
      notificationType: params.notificationType,
      status: 'pending',
    });

    const resend = getResend();
    if (!resend) {
      console.log(`[Email] Resend not configured. Would send to: ${params.to} | Subject: ${params.subject}`);
      return true;
    }

    const { error } = await resend.emails.send({
      from: `${FROM_NAME} <${FROM_EMAIL}>`,
      to: [params.to],
      subject: params.subject,
      html: params.htmlBody ?? `<pre style="font-family:sans-serif;white-space:pre-wrap">${params.body}</pre>`,
      text: params.body,
    });

    if (error) {
      console.error('[Email] Resend error:', error);
      return false;
    }

    console.log(`[Email] Sent via Resend to: ${params.to} | Subject: ${params.subject}`);
    return true;
  } catch (error) {
    console.error('[Email] Failed to send:', error);
    return false;
  }
}

/**
 * Send welcome email to new user with temporary password and first-access link
 */
export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
  temporaryPassword: string;
  loginUrl: string;
}): Promise<boolean> {
  const subject = '[Esporte Globo] Seu acesso à Plataforma de Credenciamento';

  const htmlBody = `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#2563eb,#7c3aed);padding:36px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:0.5px;">Esporte Globo</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">Plataforma de Credenciamento</p>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:40px;">
            <h2 style="margin:0 0 16px;color:#1e293b;font-size:20px;">Bem-vindo(a), ${params.name}!</h2>
            <p style="margin:0 0 24px;color:#475569;font-size:15px;line-height:1.6;">
              Seu acesso à Plataforma de Credenciamento do Esporte Globo foi criado. Use as credenciais abaixo para entrar no sistema.
            </p>

            <!-- Credentials box -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:28px;">
              <tr>
                <td style="padding:24px;">
                  <p style="margin:0 0 12px;color:#64748b;font-size:13px;text-transform:uppercase;letter-spacing:0.8px;font-weight:600;">Suas credenciais de acesso</p>
                  <table cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="padding:4px 0;color:#64748b;font-size:14px;width:80px;">Email:</td>
                      <td style="padding:4px 0;color:#1e293b;font-size:14px;font-weight:600;">${params.to}</td>
                    </tr>
                    <tr>
                      <td style="padding:4px 0;color:#64748b;font-size:14px;">Senha:</td>
                      <td style="padding:4px 0;color:#1e293b;font-size:14px;font-weight:600;font-family:monospace;letter-spacing:1px;">${params.temporaryPassword}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <p style="margin:0 0 8px;color:#475569;font-size:14px;">
              ⚠️ <strong>Importante:</strong> Você será solicitado(a) a criar uma nova senha no primeiro acesso.
            </p>

            <!-- CTA Button -->
            <div style="text-align:center;margin:32px 0 16px;">
              <a href="${params.loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#2563eb,#7c3aed);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:8px;font-size:15px;font-weight:600;letter-spacing:0.3px;">
                Acessar o Sistema
              </a>
            </div>

            <p style="margin:0 0 24px;color:#94a3b8;font-size:12px;text-align:center;">
              Se o botão não funcionar no seu email, copie e cole o link abaixo no navegador:<br/>
              <a href="${params.loginUrl}" style="color:#2563eb;word-break:break-all;font-size:12px;">${params.loginUrl}</a>
            </p>

            <p style="margin:0;color:#94a3b8;font-size:13px;text-align:center;">
              Se você não esperava este email, entre em contato com o administrador do sistema.
            </p>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f8fafc;padding:20px 40px;border-top:1px solid #e2e8f0;text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} Esporte Globo · Plataforma de Credenciamento</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
  `.trim();

  const textBody = `
Bem-vindo(a), ${params.name}!

Seu acesso à Plataforma de Credenciamento do Esporte Globo foi criado.

Credenciais de acesso:
  Email: ${params.to}
  Senha temporária: ${params.temporaryPassword}

IMPORTANTE: Você será solicitado(a) a criar uma nova senha no primeiro acesso.

Acesse o sistema em: ${params.loginUrl}

Atenciosamente,
Equipe Esporte Globo
  `.trim();

  return sendEmail({
    to: params.to,
    toName: params.name,
    subject,
    body: textBody,
    htmlBody,
    notificationType: 'WELCOME_NEW_USER',
  });
}

/**
 * Send D-10 notification (registration opening)
 * Only sends to: suppliers linked to the event + users with role 'tecnologia'
 */
export async function sendD10Notification(eventId: number): Promise<void> {
  const event = await db.getEventById(eventId);
  if (!event) return;

  const eventDateStr = new Date(event.eventDate).toLocaleDateString('pt-BR');
  const deadlineDateStr = new Date(event.registrationDeadline).toLocaleDateString('pt-BR');
  const subject = `[Esporte Globo] Abertura de Cadastro - ${event.name}`;

  // 1. Notify linked suppliers only
  const linkedSuppliers = await db.getSuppliersForEvent(eventId);
  for (const supplier of linkedSuppliers) {
    if (!supplier.contactEmail) continue;
    const body = `Prezado(a) ${supplier.contactName || supplier.name},

Informamos que o cadastro de colaboradores para o evento "${event.name}" está aberto.

Detalhes do Evento:
- Nome: ${event.name}
- Data do Evento: ${eventDateStr}
- Local: ${event.location || 'A definir'}
- Prazo de Cadastro: até ${deadlineDateStr}

Por favor, cadastre seus colaboradores através do sistema de credenciamento.

Atenciosamente,
Equipe Esporte Globo`.trim();
    await sendEmail({
      to: supplier.contactEmail,
      toName: supplier.contactName || supplier.name,
      subject,
      body,
      eventId,
      notificationType: 'D10_OPENING',
    });
  }

  // 2. Notify all users with role 'tecnologia'
  const techUsers = await db.getUsersByRole('tecnologia');
  for (const user of techUsers) {
    if (!user.email) continue;
    const body = `Prezado(a) ${user.name || user.email},

Informamos que o cadastro de colaboradores para o evento "${event.name}" está aberto.

Detalhes do Evento:
- Nome: ${event.name}
- Data do Evento: ${eventDateStr}
- Local: ${event.location || 'A definir'}
- Prazo de Cadastro: até ${deadlineDateStr}

Atenciosamente,
Equipe Esporte Globo`.trim();
    await sendEmail({
      to: user.email,
      toName: user.name || undefined,
      subject,
      body,
      eventId,
      notificationType: 'D10_OPENING',
    });
  }
}

/**
 * Send D-4 notification (registration closing soon)
 */
export async function sendD4Notification(eventId: number): Promise<void> {
  const event = await db.getEventById(eventId);
  if (!event) return;

  const eventDateStr = event.eventDate instanceof Date
    ? event.eventDate.toLocaleDateString('pt-BR')
    : new Date(String(event.eventDate) + 'T12:00:00').toLocaleDateString('pt-BR');
  const closingDateStr = event.credentialReleaseDate instanceof Date
    ? event.credentialReleaseDate.toLocaleDateString('pt-BR')
    : new Date(String(event.credentialReleaseDate) + 'T12:00:00').toLocaleDateString('pt-BR');
  const subject = `[Esporte Globo] FECHAMENTO AMANHÃ ÀS 17H - ${event.name}`;

  // Build recipient list: linked suppliers + tecnologia users
  type Recipient = { email: string; name: string };
  const recipients: Recipient[] = [];

  const linkedSuppliers = await db.getSuppliersForEvent(eventId);
  for (const s of linkedSuppliers) {
    if (s.contactEmail) recipients.push({ email: s.contactEmail, name: s.contactName || s.name });
  }
  const techUsers = await db.getUsersByRole('tecnologia');
  for (const u of techUsers) {
    if (u.email) recipients.push({ email: u.email, name: u.name || u.email });
  }

  if (recipients.length === 0) {
    console.log(`[Email] No recipients for event ${eventId}, skipping D-4 notification.`);
    return;
  }

  for (const recipient of recipients) {
    const htmlBody = `
<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;background:#f4f4f4;margin:0;padding:0">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:30px 10px">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.1)">
      <tr><td style="background:#c00;padding:24px 40px">
        <h1 style="margin:0;color:#fff;font-size:22px">⚠️ FECHAMENTO AMANHÃ ÀS 17H</h1>
      </td></tr>
      <tr><td style="padding:32px 40px">
        <p style="margin:0 0 16px">Prezado(a) <strong>${recipient.name}</strong>,</p>
        <p style="margin:0 0 24px;color:#555">O evento abaixo <strong>fecha amanhã às 17h</strong>. Após esse horário, não serão aceitas novas solicitações de credenciamento.</p>
        <table width="100%" cellpadding="12" cellspacing="0" style="background:#f8fafc;border-radius:6px;border:1px solid #e2e8f0;margin-bottom:24px">
          <tr><td width="40%" style="color:#64748b;font-size:13px">Evento</td><td style="font-weight:bold">${event.name}</td></tr>
          ${event.confronto ? `<tr><td style="color:#64748b;font-size:13px">Confronto</td><td>${event.confronto}</td></tr>` : ''}
          <tr><td style="color:#64748b;font-size:13px">Data do Evento</td><td>${eventDateStr}</td></tr>
          <tr><td style="color:#64748b;font-size:13px">Local</td><td>${event.location || 'A definir'}</td></tr>
          <tr><td style="color:#64748b;font-size:13px;color:#c00;font-weight:bold">Fechamento</td><td style="color:#c00;font-weight:bold">${closingDateStr} às 17h</td></tr>
        </table>
        <p style="margin:0 0 24px">Acesse o sistema para finalizar os cadastros pendentes antes do fechamento.</p>
      </td></tr>
      <tr><td style="background:#f8fafc;padding:20px 40px;border-top:1px solid #e2e8f0;text-align:center">
        <p style="margin:0;color:#94a3b8;font-size:12px">© ${new Date().getFullYear()} Esporte Globo · Plataforma de Credenciamento</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`.trim();

    const body = `Prezado(a) ${recipient.name},\n\nATENÇÃO: O evento "${event.name}" fecha AMANHÃ ÀS 17H (${closingDateStr}).\n\nEvento: ${event.name}\nData: ${eventDateStr}\nLocal: ${event.location || 'A definir'}\nFechamento: ${closingDateStr} às 17h\n\nAcesse o sistema para finalizar os cadastros pendentes antes do fechamento.\n\nAtenciosamente,\nEquipe Esporte Globo`;

    await sendEmail({
      to: recipient.email,
      toName: recipient.name,
      subject,
      body,
      htmlBody,
      eventId,
      notificationType: 'D4_CLOSING_WARNING',
    });
  }
}

/**
 * Send D-3 notification (event closing today at 17h)
 */
export async function sendD3Notification(eventId: number): Promise<void> {
  const event = await db.getEventById(eventId);
  if (!event) return;

  const eventDateStr = event.eventDate instanceof Date
    ? event.eventDate.toLocaleDateString('pt-BR')
    : new Date(String(event.eventDate) + 'T12:00:00').toLocaleDateString('pt-BR');
  const closingDateStr = event.credentialReleaseDate instanceof Date
    ? event.credentialReleaseDate.toLocaleDateString('pt-BR')
    : new Date(String(event.credentialReleaseDate) + 'T12:00:00').toLocaleDateString('pt-BR');
  const subject = `[Esporte Globo] FECHAMENTO HOJE às 17h - ${event.name}`;

  // Build recipient list: linked suppliers + tecnologia users
  type Recipient = { email: string; name: string };
  const recipients: Recipient[] = [];

  const linkedSuppliers = await db.getSuppliersForEvent(eventId);
  for (const s of linkedSuppliers) {
    if (s.contactEmail) recipients.push({ email: s.contactEmail, name: s.contactName || s.name });
  }
  const techUsers = await db.getUsersByRole('tecnologia');
  for (const u of techUsers) {
    if (u.email) recipients.push({ email: u.email, name: u.name || u.email });
  }

  if (recipients.length === 0) {
    console.log(`[Email] No recipients for event ${eventId}, skipping D-3 notification.`);
    return;
  }

  for (const recipient of recipients) {
    const htmlBody = `
<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;background:#f4f4f4;margin:0;padding:0">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:30px 10px">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.1)">
      <tr><td style="background:#1a1a2e;padding:24px 40px">
        <h1 style="margin:0;color:#fff;font-size:22px">🔒 FECHAMENTO HOJE ÀS 17H</h1>
      </td></tr>
      <tr><td style="padding:32px 40px">
        <p style="margin:0 0 16px">Prezado(a) <strong>${recipient.name}</strong>,</p>
        <p style="margin:0 0 24px;color:#555">O evento abaixo <strong>fecha hoje às 17h</strong>. Após esse horário, não serão aceitas novas solicitações de credenciamento.</p>
        <table width="100%" cellpadding="12" cellspacing="0" style="background:#f8fafc;border-radius:6px;border:1px solid #e2e8f0;margin-bottom:24px">
          <tr><td width="40%" style="color:#64748b;font-size:13px">Evento</td><td style="font-weight:bold">${event.name}</td></tr>
          ${event.confronto ? `<tr><td style="color:#64748b;font-size:13px">Confronto</td><td>${event.confronto}</td></tr>` : ''}
          <tr><td style="color:#64748b;font-size:13px">Data do Evento</td><td>${eventDateStr}</td></tr>
          <tr><td style="color:#64748b;font-size:13px">Local</td><td>${event.location || 'A definir'}</td></tr>
          <tr><td style="color:#64748b;font-size:13px;font-weight:bold">Fechamento</td><td style="font-weight:bold">${closingDateStr} às 17h</td></tr>
        </table>
        <p style="margin:0 0 24px">Acesse o sistema para verificar o status dos seus credenciamentos.</p>
      </td></tr>
      <tr><td style="background:#f8fafc;padding:20px 40px;border-top:1px solid #e2e8f0;text-align:center">
        <p style="margin:0;color:#94a3b8;font-size:12px">© ${new Date().getFullYear()} Esporte Globo · Plataforma de Credenciamento</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`.trim();

    const body = `Prezado(a) ${recipient.name},\n\nATENÇÃO: O evento "${event.name}" fecha HOJE às 17h (${closingDateStr}).\n\nEvento: ${event.name}\nData: ${eventDateStr}\nLocal: ${event.location || 'A definir'}\nFechamento: ${closingDateStr} às 17h\n\nAcesse o sistema para verificar o status dos seus credenciamentos.\n\nAtenciosamente,\nEquipe Esporte Globo`;

    await sendEmail({
      to: recipient.email,
      toName: recipient.name,
      subject,
      body,
      htmlBody,
      eventId,
      notificationType: 'D3_CREDENTIALS_RELEASED',
    });
  }
}

/**
 * Send accreditation status change notification
 */
export async function sendAccreditationStatusNotification(
  accreditationId: number,
  newStatus: string
): Promise<void> {
  const accreditation = await db.getAccreditationById(accreditationId);
  if (!accreditation) return;

  const collaborator = await db.getCollaboratorById(accreditation.collaboratorId);
  const event = await db.getEventById(accreditation.eventId);
  
  if (!collaborator || !event) return;

  const supplier = await db.getSupplierById(collaborator.supplierId);
  if (!supplier?.contactEmail) return;

  const statusText = {
    aprovado: 'APROVADO',
    rejeitado: 'REJEITADO',
    credenciado: 'CREDENCIADO',
    pendente: 'PENDENTE',
  }[newStatus] || newStatus;

  const subject = `[Esporte Globo] Status de Credenciamento: ${statusText} - ${collaborator.name}`;
  const body = `
Prezado(a) ${supplier.contactName || supplier.name},

O status do credenciamento foi atualizado:

Colaborador: ${collaborator.name}
CPF: ${collaborator.cpf}
Evento: ${event.name}
Novo Status: ${statusText}

${newStatus === 'rejeitado' && accreditation.notes ? `Motivo: ${accreditation.notes}` : ''}

Atenciosamente,
Equipe Esporte Globo
  `.trim();

  await sendEmail({
    to: supplier.contactEmail,
    toName: supplier.contactName || supplier.name,
    subject,
    body,
    eventId: event.id,
    notificationType: 'ACCREDITATION_STATUS_CHANGE',
  });
}

/**
 * Send password reset email
 */
export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
}): Promise<boolean> {
  const subject = '[Esporte Globo] Redefinição de Senha';
  const htmlBody = `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:linear-gradient(135deg,#2563eb,#7c3aed);padding:36px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Esporte Globo</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">Plataforma de Credenciamento</p>
          </td>
        </tr>
        <tr>
          <td style="padding:40px;">
            <h2 style="margin:0 0 16px;color:#1e293b;font-size:20px;">Redefinição de Senha</h2>
            <p style="margin:0 0 16px;color:#475569;font-size:15px;line-height:1.6;">Olá, <strong>${params.name}</strong>!</p>
            <p style="margin:0 0 24px;color:#475569;font-size:15px;line-height:1.6;">Recebemos uma solicitação para redefinir a senha da sua conta. Clique no botão abaixo para criar uma nova senha:</p>
            <div style="text-align:center;margin:32px 0;">
              <a href="${params.resetUrl}" style="display:inline-block;background:linear-gradient(135deg,#2563eb,#7c3aed);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:8px;font-size:15px;font-weight:600;">Redefinir Senha</a>
            </div>
            <p style="margin:0 0 16px;color:#64748b;font-size:13px;line-height:1.6;">⏱️ <strong>Atenção:</strong> Este link é válido por <strong>1 hora</strong> e pode ser usado apenas uma vez.</p>
            <p style="margin:0 0 24px;color:#64748b;font-size:13px;line-height:1.6;">Se você não solicitou a redefinição de senha, ignore este email. Sua senha permanecerá a mesma.</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />
            <p style="margin:0;color:#94a3b8;font-size:12px;">Se o botão não funcionar, copie e cole este link no seu navegador:<br/><a href="${params.resetUrl}" style="color:#2563eb;word-break:break-all;">${params.resetUrl}</a></p>
          </td>
        </tr>
        <tr>
          <td style="background:#f8fafc;padding:20px 40px;border-top:1px solid #e2e8f0;text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} Esporte Globo · Plataforma de Credenciamento</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`.trim();

  const textBody = `Olá, ${params.name}!\n\nRecebemos uma solicitação para redefinir a senha da sua conta.\n\nAcesse o link abaixo para criar uma nova senha (válido por 1 hora):\n${params.resetUrl}\n\nSe você não solicitou a redefinição de senha, ignore este email.\n\nAtenciosamente,\nEquipe Esporte Globo`;

  return sendEmail({
    to: params.to,
    toName: params.name,
    subject,
    body: textBody,
    htmlBody,
    notificationType: 'PASSWORD_RESET',
  });
}

/**
 * Process pending notifications (to be called by cron job)
 */
export async function processPendingNotifications(): Promise<void> {
  const pending = await db.getPendingNotifications();

  for (const notification of pending) {
    try {
      console.log(`[Email] Processing: ${notification.subject} to ${notification.recipientEmail}`);
      await db.updateNotificationStatus(notification.id, 'sent');
    } catch (error: any) {
      console.error(`[Email] Failed to send notification ${notification.id}:`, error);
      await db.updateNotificationStatus(notification.id, 'failed', error.message);
    }
  }
}
