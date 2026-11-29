import type { Locale } from '@/lib/i18n';
import AdminDashboard from '@/app/_components/admin-dashboard';
import { courseCatalog } from '@/lib/course-catalog';
export const metadata={title:'Удирдлага — InnoLab',robots:{index:false,follow:false}};
export default async function AdminPage({locale='mn'}:{locale?:Locale}={}){return <AdminDashboard locale={locale} catalog={(await courseCatalog()).map(({slug,title})=>({slug,title}))}/>;}
