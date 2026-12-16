import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { requiredEnv, requiredList, requiredPort } from '../../src/shared/env.ts';

function withEnv(name: string, value: string | undefined, run: () => void) {
  const previous = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  try {
    run();
  } finally {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  }
}

describe('variáveis de ambiente obrigatórias', () => {
  test('falha quando a variável não existe ou está vazia, em vez de usar um valor padrão', () => {
    withEnv('SIA_TESTE', undefined, () => assert.throws(() => requiredEnv('SIA_TESTE'), /SIA_TESTE não definida/));
    withEnv('SIA_TESTE', '', () => assert.throws(() => requiredPort('SIA_TESTE'), /SIA_TESTE não definida/));
  });

  test('aceita só portas válidas', () => {
    withEnv('SIA_TESTE', '3334', () => assert.equal(requiredPort('SIA_TESTE'), 3334));
    for (const invalid of ['0', '70000', '33.4', 'abc']) {
      withEnv('SIA_TESTE', invalid, () => assert.throws(() => requiredPort('SIA_TESTE'), /deve ser uma porta/));
    }
  });

  test('lê listas separadas por vírgula, sem itens vazios', () => {
    withEnv('SIA_TESTE', ' localhost, sia.example.org ,', () =>
      assert.deepEqual(requiredList('SIA_TESTE'), ['localhost', 'sia.example.org']),
    );
    withEnv('SIA_TESTE', ' , ', () => assert.throws(() => requiredList('SIA_TESTE'), /ao menos um valor/));
  });
});
