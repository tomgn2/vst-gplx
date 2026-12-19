export const dynamic = 'force-dynamic';
export default function robots() {
  if(process.env.STUDENT_DEV === '1')return {rules:{userAgent:'*',disallow:'/'}};
  const url=process.env.SITE_URL || 'https://gplx.vst.edu.vn';
  return {rules:{userAgent:'*',allow:'/',disallow:'/api/'},sitemap:new URL('/sitemap.xml',url).href};
}
