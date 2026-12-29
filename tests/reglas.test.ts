import { expect, it } from 'vitest'
import { costoEnvio, rucValido } from '@/lib/reglas'
const zonas = [{ distrito: 'Barranco', tarifa: 4.5, gratisDesde: 150 }, { distrito: 'La Molina', tarifa: 6, gratisDesde: null }]
it('envío', () => {
  expect(costoEnvio(zonas, 'Barranco', 149.99)).toBe(4.5); expect(costoEnvio(zonas, 'Barranco', 150)).toBe(0)
  expect(costoEnvio(zonas, 'La Molina', 900)).toBe(6); expect(costoEnvio(zonas, 'Arequipa', 900)).toBeNull()
})
it('RUC', () => { expect(rucValido('20100070970')).toBe(true); expect(rucValido('20100070971')).toBe(false); expect(rucValido('12345678901')).toBe(false) })
