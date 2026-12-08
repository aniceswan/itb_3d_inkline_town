# Model acuan gedung ITB (Sketchfab)

Model-model ini **hanya dipakai sebagai acuan ukuran** (panjang, lebar, tinggi, bentuk atap,
letak jendela). Bangunan di game digambar ulang sendiri dengan gaya tinta; mesh aslinya tidak
dimasukkan ke game. File unduhan di folder ini tidak ikut ke git (lihat `.git/info/exclude`).

## Cara mengunduh

1. Login ke Sketchfab (akun gratis cukup).
2. Buka link di tabel, klik **Download 3D Model**.
3. Pilih **glTF** atau **GLB** (biasanya "Autoconverted format"). Kalau yang terunduh `.zip`,
   tidak perlu diekstrak.
4. Simpan di folder ini dengan nama file pada kolom **Simpan sebagai** (`.glb` atau `.zip`).

## Daftar

| Prioritas | Gedung | Simpan sebagai | Pembuat | Face | Link |
|---|---|---|---|---|---|
| 1 | Labtek ITB (revisi material) | `labtek-nugolc-2.glb` | nugolc | 115.745 | https://sketchfab.com/3d-models/labtek-itb-materialrevision-d72c4f4d740646858d9b299ef2aac51c |
| 1 | Satu Labtek ITB | `labtek-nugolc-1.glb` | nugolc | 28.261 | https://sketchfab.com/3d-models/one-labtek-itb-5e537a6732c24771a0da2de3ce6898a4 |
| 1 | Masjid Salman ITB | `salman-fikrirafaa.glb` | Fikrirafaa | 12.038 | https://sketchfab.com/3d-models/masjid-salman-itb-81c37d5a91824a84980a73f256af7c81 |
| 1 | ITB satu kampus (balok) | `kampus-itb-gitf.glb` | rusdywastu2020 | 479.747 | https://sketchfab.com/3d-models/itb-gitf-da47f8a746bd45dfab89fdc5018ce150 |
| 2 | Gedung Teknik ITB | `gedung-teknik.glb` | 26_dito | 76.194 | https://sketchfab.com/3d-models/gedung-teknik-itb-57b66510a0b847f697bfb7af9c02c56d |
| 2 | Sabuga | `sabuga.glb` | fadlijo29 | 19.262 | https://sketchfab.com/3d-models/sabuga-51925a233c1840fe8af4ee2f567a78ff |
| 2 | Masjid Salman ITB (finpro) | `salman-fadia.glb` | fadia.aulia | 15.342 | https://sketchfab.com/3d-models/finpro-masjid-salman-itb-ea8cc8fb5a5148278a0a96c5cc03cf3d |
| 2 | Masjid Salman ITB | `salman-rusdy.glb` | rusdywastu2020 | 4.767 | https://sketchfab.com/3d-models/masjid-salman-itb-d9389a3d0a304e32b42c4443512e5ed9 |
| 2 | Pusat Informasi ITB | `pusat-informasi.glb` | rusdywastu2020 | 10.178 | https://sketchfab.com/3d-models/pusat-informasi-itb-c80138a15e924de3b52759f7195d2c84 |
| 3 | Labtek (tugas arsitektur) | `labtek-nafaz-1.glb` | Naf_az | 147.440 | https://sketchfab.com/3d-models/labtek-finpro-arsi-3c1e78b2e11d49fb90f73fea4fee5a7d |
| 3 | Labtek (prak. GKV), kemungkinan sama dengan di atas | `labtek-nafaz-2.glb` | Naf_az | 147.440 | https://sketchfab.com/3d-models/prakgkv-labtek-arsi-26a772e4d99e45c8a1bbb19355b3d5f7 |
| 3 | Labtek (prak. GKV finpro), kemungkinan sama dengan di atas | `labtek-nafaz-3.glb` | Naf_az | 147.440 | https://sketchfab.com/3d-models/prak-gkv-finpro-labtek-arsi-f9c9bd915f8a4f8790c22fcf1ba216d5 |

Prioritas 1 sudah cukup untuk mulai: Labtek (acuan atap Aula Barat dan Labtek), Masjid Salman,
dan satu kampus (acuan letak gedung di peta). Prioritas 2–3 menyusul kalau sempat.

Untuk **Aula Barat / Aula Timur** tidak ada model di Sketchfab. Foto dari beberapa sisi (depan,
samping, ujung atap) bisa ditaruh di `referensi/foto/`.

## Setelah diunduh

```sh
node alat-itb/ukur-glb.mjs referensi/labtek-nugolc-1.glb
```

Hasilnya (ringkasan ukuran + gambar tampak atas, depan, samping) ada di `referensi/hasil/`.
