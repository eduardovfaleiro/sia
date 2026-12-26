import type { Metadata } from "next";
import { Container, Heading, List, Stack, Text, TextLink } from "@/shared/ui";

const CONTACT_EMAIL = "eduardoviniciusfaleiro@gmail.com";

export const metadata: Metadata = {
  title: "Privacidade",
  description: "O que a Sia coleta, para que usa e com quem compartilha.",
};

export default function PrivacidadePage() {
  return (
    <Container page reading>
      <Stack gap="lg">
        <Heading level={1}>Privacidade</Heading>
        <Text>A Sia não tem cadastro, não pede seus dados e não vende nada a ninguém.</Text>
        <Stack gap="sm">
          <Heading level={2} size="subtitle">
            No site
          </Heading>
          <Text>
            Contamos as visitas de forma anônima com o Vercel Web Analytics, sem cookies. Os filtros que você escolhe
            ficam no endereço da página.
          </Text>
        </Stack>
        <Stack gap="sm">
          <Heading level={2} size="subtitle">
            Na conversa com a IA
          </Heading>
          <Text>
            Quando você conecta a Sia ao Claude, ao ChatGPT ou a outra IA, essa IA nos envia só o que precisa para a
            consulta, como o país, a busca e, se você pedir um e-mail, o assunto e o texto dele. Usamos isso para
            responder na hora e não guardamos. A sua conversa fica com a empresa da IA, pelas regras dela.
          </Text>
        </Stack>
        <Stack gap="sm">
          <Heading level={2} size="subtitle">
            Quem mais participa
          </Heading>
          <List>
            <li>
              Vercel: hospeda o site e o conector, e registra dados técnicos dos acessos, como o IP, por tempo limitado.
            </li>
            <li>Supabase: guarda as oportunidades, que são públicas. Não há dados de visitantes.</li>
            <li>Tally: recebe o que você escreve no formulário de feedback.</li>
            <li>Google e Apple: cuidam da sua agenda, se você a conectar. Nós não vemos os seus eventos.</li>
          </List>
          <Text>Usamos o IP por até um minuto, só na memória, para limitar o excesso de pedidos ao conector.</Text>
        </Stack>
        <Stack gap="sm">
          <Heading level={2} size="subtitle">
            Contato
          </Heading>
          <Text>
            Dúvidas ou pedidos: <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>. Atualizado em 26
            de dezembro de 2026.
          </Text>
        </Stack>
      </Stack>
    </Container>
  );
}
