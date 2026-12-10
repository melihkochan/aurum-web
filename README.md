# Aurum Web — Kişisel Finans Paneli

Aurum mobil uygulaması (`aurum`) ile gerçek zamanlı senkronize çalışan web panelidir.

## Vercel Kurulumu

1. Vercel panelinden **Add New Project** → `melihkochan/aurum-web` deposunu seçin.
2. Framework Preset: **Vite** (Build Command: `npm run build`, Output Directory: `dist`).
3. **Environment Variables** bölümüne aşağıdaki 2 değişkeni ekleyin:
   - `VITE_SUPABASE_URL` = Supabase Proje URL'niz
   - `VITE_SUPABASE_ANON_KEY` = Supabase Publishable / Anon anahtarınız
4. Deploy tamamlandıktan sonra **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs** içine Vercel adresinizi (`https://siteniz.vercel.app/**`) ekleyin.
