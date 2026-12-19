import {posts} from '../lib/blog';
import {grades,seoPaths} from '../lib/gplx';

export const dynamic = 'force-dynamic';
export default function sitemap() {
  if(process.env.STUDENT_DEV === '1')return [];
  const base=process.env.SITE_URL || 'https://gplx.vst.edu.vn';
  return ['/','/blog',...seoPaths,...Object.keys(grades).map(hang=>`/gplx/${hang}`),
    ...posts.map(post=>`/blog/${post.slug}`)].map(path=>({url:new URL(path,base).href}));
}
