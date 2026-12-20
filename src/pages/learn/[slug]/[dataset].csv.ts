import type { APIRoute } from 'astro';
import {coursePath} from '../../../data/first-experiment';
import {training, orders} from '../../../lib/print-lab.mjs';

// ASCII headings include the units. Keep observed results for new orders out of the training sheet.
const sheets = {
  training: [
    ['order','estimate_min','actual_min'],
    ...training.map(([x,y],i)=>[i+1,x,y])
  ],
  orders: [
    ['order','estimate_min','layers','estimated_g','actual_min'],
    ...orders.map(o=>[o.name,o.x,o.layers,o.grams,o.actual])
  ]
};
export function getStaticPaths() {
  const slug = coursePath?.id;
  return slug ? Object.keys(sheets).map(dataset=>({params:{slug,dataset}})) : [];
}
export const GET: APIRoute = ({params})=>{
  const table = sheets[params.dataset as keyof typeof sheets];
  return new Response(table.map(row=>row.join(',')).join('\r\n')+'\r\n',{
    headers:{'Content-Type':'text/csv; charset=utf-8'}
  });
};
