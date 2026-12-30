// Recuperação de acesso admin (uso manual e temporário).
//
// Lê do ambiente:
//   DATABASE_URL         (usada pelo Prisma)
//   RESET_ADMIN_EMAIL    e-mail do usuário admin a criar/atualizar
//   RESET_ADMIN_PASSWORD senha nova (mínimo de 10 caracteres)
//   RESET_ADMIN_NOME     opcional; padrão "Administrador" na criação
//
// Sem RESET_ADMIN_EMAIL/RESET_ADMIN_PASSWORD válidos, encerra com erro
// sem alterar nada. Nunca imprime senha, hash ou DATABASE_URL.
//
// IMPORTANTE: enquanto RESET_ADMIN_EMAIL/RESET_ADMIN_PASSWORD existirem
// no ambiente e este script rodar na subida, a senha será redefinida a
// cada inicialização. Depois de recuperar o acesso, remova as variáveis
// RESET_* e volte o comando de start ao normal (`npm start`).

const email = process.env.RESET_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.RESET_ADMIN_PASSWORD;
const nomeInformado = process.env.RESET_ADMIN_NOME?.trim() || null;
const nome = nomeInformado || 'Administrador';

function falhar(mensagem) {
  console.error(`Erro: ${mensagem}`);
  console.error('Nenhuma alteração foi feita.');
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  falhar('DATABASE_URL não está configurada no ambiente.');
}
if (!email) {
  falhar('RESET_ADMIN_EMAIL não está configurada no ambiente.');
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  falhar('RESET_ADMIN_EMAIL não parece um e-mail válido.');
}
if (!password) {
  falhar('RESET_ADMIN_PASSWORD não está configurada no ambiente.');
}
if (password.length < 10) {
  falhar('RESET_ADMIN_PASSWORD precisa ter pelo menos 10 caracteres.');
}

// Imports depois da validação: erro de configuração não depende das
// dependências nem toca no banco.
const { PrismaClient } = await import('@prisma/client');
const bcrypt = (await import('bcrypt')).default;

const prisma = new PrismaClient();

try {
  const usuarios = await prisma.usuarios.findMany({
    select: { email: true, nome: true, nivel: true },
    orderBy: { email: 'asc' },
  });

  console.log(`Usuários existentes (${usuarios.length}):`);
  if (usuarios.length === 0) {
    console.log('  (nenhum usuário cadastrado)');
  }
  for (const usuario of usuarios) {
    console.log(`  - ${usuario.email} | ${usuario.nome} | ${usuario.nivel}`);
  }

  const senhaHash = await bcrypt.hash(password, 10);

  const admin = await prisma.usuarios.upsert({
    where: { email },
    update: {
      senha: senhaHash,
      nivel: 'admin',
      ...(nomeInformado ? { nome: nomeInformado } : {}),
    },
    create: {
      email,
      nome,
      senha: senhaHash,
      nivel: 'admin',
    },
    select: { email: true, nome: true, nivel: true },
  });

  console.log(`Sucesso: acesso admin pronto para ${admin.email} (${admin.nome}).`);
  console.log('Entre no app com esse e-mail e a senha definida em RESET_ADMIN_PASSWORD.');
  console.log('ATENÇÃO: remova RESET_ADMIN_EMAIL e RESET_ADMIN_PASSWORD do ambiente');
  console.log('e volte o comando de start ao normal (npm start). Enquanto essas');
  console.log('variáveis existirem, a senha é redefinida a cada subida do serviço.');
} catch (error) {
  // Não imprimir error.message: erros de conexão podem conter a DATABASE_URL.
  console.error(`Erro ao redefinir o acesso admin (${error?.code || error?.name || 'erro desconhecido'}).`);
  console.error('Verifique a conexão com o banco (DATABASE_URL) e tente novamente.');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
