/** Autor y licencia de las fotos de Wikimedia Commons. Solo se muestran las que siguen en uso. */
const C = 'https://commons.wikimedia.org/wiki/File:', L = 'https://creativecommons.org/licenses/'
export const CREDITOS: Record<string, { autor: string; licencia: string; url?: string; fuente: string }> = {
  'barco-420': { autor: 'Bilby', licencia: 'CC BY-SA 3.0', url: L + 'by-sa/3.0/', fuente: C + '420_Mythologies_cresting_a_wave.jpg' },
  'barco-snipe-2': { autor: 'Ricardo Lobato', licencia: 'dominio público', fuente: C + 'Winnersbebum1.JPG' },
  'barco-lightning': { autor: 'Ahunt', licencia: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/', fuente: C + 'Lightning_sailboat_0288.jpg' },
  'barco-j24-2': { autor: 'Jeuwre', licencia: 'CC BY-SA 4.0', url: L + 'by-sa/4.0/', fuente: C + 'J70_Gennaker_001.jpg' },
  'barco-cruceros-2': { autor: 'Ken Heaton', licencia: 'CC BY-SA 4.0', url: L + 'by-sa/4.0/', fuente: C + "20130721_Race_the_Cape_2013_-_Leg_3_Great_Bras_d'Or_0112.jpg" },
  'barco-windsurf': { autor: 'Sue Winston (Winniepix)', licencia: 'CC BY 2.0', url: L + 'by/2.0/', fuente: C + 'Goya-ed_to_the_max_(22795878944).jpg' },
  'barco-kitesurf': { autor: 'Thamara Salas Murillo', licencia: 'CC BY 4.0', url: L + 'by/4.0/', fuente: C + 'Kite_Surf,_Playon_-_Paracas.jpg' },
  'barco-wingfoil': { autor: 'Kirt Edblom', licencia: 'CC BY-SA 2.0', url: L + 'by-sa/2.0/', fuente: C + 'Wing_foiling_in_Maui,_Hawaii.jpg' },
  'barco-sup': { autor: 'Maja Mielęcka', licencia: 'CC BY-SA 4.0', url: L + 'by-sa/4.0/', fuente: C + 'Stand_up_paddle.jpg' },
  'barco-big-surf': { autor: 'Margarethallahan', licencia: 'CC BY-SA 4.0', url: L + 'by-sa/4.0/', fuente: C + 'Maggie_Hallahan_Jaws_Hawaii.jpg' },
}
