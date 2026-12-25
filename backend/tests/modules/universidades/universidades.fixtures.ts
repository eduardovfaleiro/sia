export type FakeConvenio = Record<string, string | undefined>;

const DEFAULT_ROWS: FakeConvenio = {
  'Instituicão': 'Universidade de Exemplo',
  'Área': 'Todas as áreas do conhecimento em comum',
  'Site': anchor('https://www.exemplo.edu/'),
  'Início': '14/09/2018',
  'Término': '14/09/2028',
  'Observações': 'PORTARIA No 1/2022/SINTER',
  'Coordenador': 'Pessoa Fictícia',
  'Disponibilidade para Intercâmbio': 'Sim',
  'Localização': mapsAnchor('-27.961750,153.382660'),
};

export function anchor(url: string): string {
  return `<a href='${url}' target='_blank'>${url}</a>`;
}

export function mapsAnchor(coordinates: string): string {
  return `<a href='https://maps.google.com/maps?daddr=${coordinates}' target='_blank' style='color: blue'>Link</a>`;
}

export function makeTable(overrides: FakeConvenio = {}): string {
  const rows = Object.entries({ ...DEFAULT_ROWS, ...overrides })
    .filter(([, value]) => value !== undefined)
    .map(([label, value]) => `<tr><td style="font-size:small; border:none"><b>${label}: </b>${value}<br></td></tr>`)
    .join('');
  return `<table style="border:solid darkblue">\n\t\t\t${rows}\t\t\t</table>`;
}

export function makePage(countries: Record<string, string[]>): string {
  const sections = Object.entries(countries)
    .map(([name, tables]) => `<h3><a href="#${name}">${name}</a></h3>\n<div>\n<p>\n${tables.join('\n')}\n</p>\n</div>`)
    .join('\n');
  return `<html><body><h3>Menu</h3><table><tr><td>layout</td></tr></table>
<article><div class="content clearfix"><div id="accordiondiv">
${sections}
</div></div></article></body></html>`;
}
