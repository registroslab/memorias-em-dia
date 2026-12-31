// Textos de data e quantidade. Datas são texto AAAA-MM-DD: nunca passam por new Date(texto), que muda o dia.

import { diaDaSemana } from './calculos.js';

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const HUMORES = ['Ótimo', 'Bom', 'Normal', 'Cansado', 'Difícil'];

export const maiuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);
export const semanaDe = (data) => SEMANA[diaDaSemana(data)];
export const mesDe = (data) => MESES[Number(data.slice(5, 7)) - 1];
export const diaEMes = (data) => `${Number(data.slice(8, 10))} de ${mesDe(data)}`;
export const dataLonga = (data) => `${diaEMes(data)} de ${data.slice(0, 4)}`;
export const dataCurta = (data) => data.split('-').reverse().join('/');
export const contar = (quantos, um, varios) => `${quantos} ${quantos === 1 ? um : varios}`;

/** "Bom · Praia · com Ana, Beto" */
export function resumoDe({ humor, lugar, pessoas }) {
  return [HUMORES[humor], lugar, pessoas && `com ${pessoas}`].filter(Boolean).join(' · ');
}
