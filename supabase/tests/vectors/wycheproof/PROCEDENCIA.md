# Procedencia de los vectores de Wycheproof

`ecdsa_secp256r1_sha256_p1363_test.json` se descargó el 1 de diciembre de 2026 de
`https://raw.githubusercontent.com/C2SP/wycheproof/main/testvectors_v1/ecdsa_secp256r1_sha256_p1363_test.json`
(SHA-256 `c60de693930e386c3a5472d08081623ef8504decc54b38ac01ec6b2a2575c986`). Contiene 262 casos de
verificación de firmas ECDSA P-256 con SHA-256 en formato IEEE P1363 (r || s): 173 válidos y 89
inválidos.

Licencia: Apache-2.0, cuyo texto completo es `LICENSE` en esta carpeta, copiado del mismo
repositorio. Solo se usa como dato de prueba (D-045). No se ha modificado.

Lo usa `supabase/functions/_shared/firma.test.ts`.
