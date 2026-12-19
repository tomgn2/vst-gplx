import BlogCards from '../blog-cards';
import {SiteFooter,SiteHeader} from '../site-header';
import '../landing.css';
export const metadata={title:'Cẩm nang học lái xe | Học Lái Xe VST',
  description:'Hướng dẫn ôn thi GPLX, kỹ năng lái xe an toàn và quy định giao thông đường bộ Việt Nam.',
  alternates:{canonical:'/blog'}};
export default function Blog(){return <><SiteHeader/><main className="seo-wrap seo-detail"><BlogCards/></main><SiteFooter/></>;}
