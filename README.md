# Yapay Zekâ Blog Otomasyonu

Her sabah kendi kendine bir blog yazısı yazan ve yayınlayan küçük bir sistem. Bilgisayarınıza hiçbir şey kurmanız gerekmez; her şey tarayıcıdan yapılır.

## Ne yapar?

```
Her sabah 09:10
      │
      ▼
GitHub Actions otomasyonu çalıştırır
      │
      ▼
konular.json'dan sıradaki konu seçilir
      │
      ▼
Claude, talimat.md'ye uyarak yazıyı yazar
      │
      ▼
Program yazıyı kurallar.json'a göre denetler ──► sorun varsa Claude düzeltir (en fazla 2 kez)
      │
      ▼
Yazı repoya kaydedilir, durum.json güncellenir
      │
      ▼
Vercel siteyi yeniden yayınlar
```

## Maliyeti ne?

- **GitHub, GitHub Actions ve Vercel (Hobby planı) ücretsizdir.** Vercel Hobby, kişisel ve ticari olmayan projeler içindir.
- **Tek gider Claude API.** Ücretsiz kotası yok, kredi yüklemeniz gerekir. Varsayılan ayarlarla bir yazı yaklaşık 10–15 sent tutar; 5 dolar 30–40 yazıya yeter. Güncel fiyatlar: https://www.anthropic.com/pricing
- Sürpriz fatura olmasın diye Anthropic Console'da **Settings → Limits** bölümünden aylık harcama limiti koyun. Otomatik yükleme (auto-reload) açmayın.
- Daha ucuz bir model kullanmak isterseniz `ayarlar.json` içindeki `model` değerini değiştirin (aşağıdaki tabloya bakın).

## Kurulum (yaklaşık 20 dakika)

1. **Şablonu kopyalayın.** Bu sayfanın üstündeki **Use this template → Create a new repository** düğmesine basın. Repoya bir ad verin ve **Public** seçin.
2. **Claude API anahtarı alın.** https://console.anthropic.com adresine girin.
   - **Billing** bölümünden 5 dolar kredi yükleyin.
   - **Settings → Limits** bölümünden harcama limiti koyun.
   - **API Keys → Create Key** ile bir anahtar oluşturun. `sk-ant-` ile başlayan anahtarı kopyalayın; bir daha gösterilmez.
3. **Anahtarı repoya ekleyin.** Yeni reponuzda **Settings → Secrets and variables → Actions → New repository secret** bölümünü açın. Name: `ANTHROPIC_API_KEY`. Secret: kopyaladığınız anahtar.
4. **Yazma iznini açın.** **Settings → Actions → General → Workflow permissions** bölümünde **Read and write permissions** seçip kaydedin. Workflow dosyası yazma iznini zaten kendisi istiyor ve çoğu kişisel hesapta bu yeterli; bu ayar, iznin repo tarafında kapalı olmadığından emin olmak için.
5. **Siteyi Vercel'de yayınlayın.** https://vercel.com adresine GitHub hesabınızla girin.
   - **Add New → Project** deyin ve reponuzu seçin. Ayarlara dokunmayın; Astro otomatik tanınır.
   - **Deploy** deyin. Birkaç dakika sonra siteniz `https://<proje-adı>.vercel.app` adresinde açılır.
6. **Deneme yapın.** Reponuzda **Actions** sekmesini açın. Uyarı çıkarsa **I understand my workflows, go ahead and enable them** deyin.
   - **Günlük Yazı → Run workflow** deyin, **Deneme** kutusunu işaretleyip çalıştırın.
   - Bitince (2–4 dakika) çalışmanın sayfasında **Artifacts → onizleme** dosyasını indirin, içindeki `onizleme.html` dosyasını açın.
7. **İlk gerçek yazı.** **Run workflow** deyin, bu kez Deneme kutusunu boş bırakın.
   - Bitince repoda "Yeni yazı" adlı bir kayıt (commit) görünür.
   - Vercel siteyi birkaç dakika içinde yeniden yayınlar.

Bundan sonra her sabah 09:10'da kendiliğinden bir yazı yayınlanır. `src/content/yazilar/ornek-yazi.md` dosyasını ilk yazınızdan sonra silebilirsiniz.

## Kendinize uyarlayın

Değiştireceğiniz her şey dört dosyada. Dosyayı GitHub'da açıp kalem simgesine basarak düzenleyin, ardından **Commit changes** deyin.

| Dosya | Ne işe yarar? | Ne değiştirebilirsiniz? |
|---|---|---|
| `konular.json` | Yazılacak konuların listesi | Kendi konularınızı yazın. Her konuda `no` (benzersiz sayı), `baslik` ve isteğe bağlı `notlar` olsun. Yazılmış bir konunun `no` değerini değiştirmeyin. |
| `talimat.md` | Claude'a verilen yazı talimatı | Blogunuzun okurunu, sesini ve kendi kurallarınızı yazın. `BURAYI DEĞİŞTİRİN` notları yol gösterir. |
| `kurallar.json` | Yazının denetlendiği kurallar | Kelime aralığı, ara başlık sayısı, açıklama uzunluğu, etiket sayısı, yasak ifadeler, benzerlik eşiği, düzeltme turu sayısı. |
| `ayarlar.json` | Genel ayarlar | `site_adi`, `model` (`claude-opus-5-5`, daha ucuz: `claude-sonnet-5-5`, `claude-haiku-5-5`), `effort` (`low`/`medium`/`high`), `gunluk_yazi` (bir günde en fazla kaç yazı; aşağıya bakın). |

Saati değiştirmek için `.github/workflows/gunluk-yazi.yml` dosyasındaki `cron` satırını düzenleyin. Saatler UTC'dir; Türkiye saatinden 3 çıkarın.

**Günde birden fazla yazı:** Her çalışma tek yazı yazar. `gunluk_yazi` yalnızca bir günde en fazla kaç yazıya izin verildiğini belirler. Günde 2 yazı için `gunluk_yazi` değerini 2 yapın ve workflow dosyasında `cron` satırının altına ikinci bir saat ekleyin:

```yaml
  schedule:
    - cron: "10 6 * * *"    # 09:10
    - cron: "10 15 * * *"   # 18:10
```

`durum.json` dosyasını elle değiştirmeyin; hangi konunun yazıldığını otomasyon orada tutar.

## Sorun giderme

Çalışma kırmızı bittiyse: Actions'ta çalışmayı açın, **yazi** kutusuna tıklayın ve kırmızı adımın son satırlarına bakın.

| Görülen mesaj | Anlamı ve çözümü |
|---|---|
| `Secret eklenmemiş: ANTHROPIC_API_KEY` | Kurulumun 3. adımı yapılmamış ya da secret adı yanlış yazılmış. |
| `credit balance is too low` | Claude kredisi bitti. Console'dan kredi yükleyin; ertesi gün kaldığı yerden devam eder. |
| `invalid x-api-key` / `authentication` | Anahtar yanlış kopyalanmış ya da silinmiş. Yeni anahtar oluşturup secret'ı güncelleyin. |
| `... okunamadı: JSON hatası (satır N)` | O dosyada virgül ya da tırnak hatası var. Satır numarasına bakın; en sık hata son elemandan sonra fazladan virgül koymaktır. |
| `konular.json: ... "baslik" eksik` / `iki kez kullanılmış` | Konu listesinde eksik ya da tekrar eden bilgi var. |
| `Yazı 3 turda denetimden geçemedi` | Claude kuralları tutturamadı. Kurallar çok sıkı olabilir (ör. kelime aralığı dar); `kurallar.json` dosyasını gevşetin. |
| `Yazı repoya gönderilemedi` | Yazı üretildi ama repoya kaydedilemedi. Önce kurulumun 4. adımını (yazma izni) kontrol edin. Ayar doğruysa en sık sebep, aynı anda repoya başka bir değişikliğin gelmesidir: **Run workflow** ile tekrar deneyin. |
| `Bugünün kotası dolu` | Hata değil: bugünün yazısı zaten yayınlandı. |
| `Tüm konular yazıldı` | Hata değil: `konular.json` dosyasına yeni konu ekleyin. |

**Vercel'de repom listede çıkmıyor:** Vercel'in GitHub uygulaması yalnızca seçili repolara erişiyor olabilir. Listenin altındaki **Adjust GitHub App Permissions** bağlantısına tıklayın, **Repository access** bölümünde reponuzu ekleyip **Save** deyin. Listenin üstündeki hesap seçicide doğru GitHub hesabının seçili olduğundan da emin olun.

**Çalışma yeşil ama site güncellenmedi:** Vercel'de projenizin **Deployments** sekmesine bakın.
- "Yeni yazı" kaydı için bir yayın görünmüyorsa, kaydı atan hesabın Vercel projesine erişimi olmayabilir. Workflow kaydı Actions'ı başlatan GitHub hesabının adıyla atar. Vercel'e aynı GitHub hesabıyla girdiğinizden emin olun.
- Yayın görünüyor ama hata vermişse, hatanın kaydına tıklayın; çoğunlukla bir yazı dosyasının üst kısmındaki biçim bozulmuştur.

## İsteğe bağlı: bilgisayarda çalıştırma

Node.js 22 veya üstü gerekir.

```bash
npm install
npm test                                   # testleri çalıştırır
npm run dev                                # siteyi http://localhost:4321 adresinde açar
ANTHROPIC_API_KEY=sk-ant-... npm run deneme  # yazı üretir, yayınlamaz: cikti/onizleme.html
```

## Lisans

MIT. `LICENSE` dosyasındaki `<ad soyad>` yerine kendi adınızı yazın.
