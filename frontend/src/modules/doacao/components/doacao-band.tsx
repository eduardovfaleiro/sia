import QRCode from "qrcode";
import { Band, Cluster, Container, CopyButton, Heading, QrCode, Stack, Text } from "@/shared/ui";
import { readPixRecipient } from "../doacao.config";
import { buildPixPayload } from "../doacao.pix";

export async function DoacaoBand() {
  const payload = buildPixPayload(await readPixRecipient());
  const svg = await QRCode.toString(payload, { type: "svg", margin: 2 });

  return (
    <Band as="section" edge="top">
      <Container>
        <Cluster gap="lg" align="center">
          <QrCode svg={svg} label="QR code Pix para doação" />
          <Stack gap="sm" align="start">
            <Heading level={2} size="subtitle">
              Gostou? Me pague um café ☕
            </Heading>
            <Text>
              Aponte a câmera do app do seu banco para o QR code, ou copie o código e cole em Pix Copia e Cola. Você
              escolhe o valor.
            </Text>
            <CopyButton text={payload} label="Copiar código Pix" />
          </Stack>
        </Cluster>
      </Container>
    </Band>
  );
}
