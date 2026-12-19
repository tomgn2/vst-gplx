import './tokens.css';
import './style.css';
import {SessionProvider} from './session';
export const viewport={themeColor:'#034d11'};
export const metadata = {
  metadataBase:new URL(process.env.SITE_URL || 'https://gplx.vst.edu.vn'),
  title:'Học Lái Xe VST | Ôn thi GPLX A1, A, B, C, D',
  description:'Ôn thi lý thuyết giấy phép lái xe hạng A1, A, B, C, D. Luyện câu hỏi, ôn câu điểm liệt và thi thử ngẫu nhiên miễn phí, không cần đăng nhập.',
  alternates:{canonical:'/'},
  openGraph:{type:'website',locale:'vi_VN',siteName:'Học Lái Xe VST',
    title:'Học Lái Xe VST | Ôn thi lý thuyết GPLX',
    description:'Luyện câu hỏi, ôn câu điểm liệt và thi thử GPLX hạng A1, A, B, C, D.',url:'/'},
  robots:process.env.STUDENT_DEV === '1' ? {index:false,follow:false} : {index:true,follow:true},
};
export default function Layout({children}) {
  return <html lang="vi"><body><SessionProvider>{children}</SessionProvider></body></html>;
}
