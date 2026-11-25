---
title: "[TLS] 인증서 내용들"
date: 2026-11-17 12:00:00 +0900
categories: [CS, Network]
tags: [tls, mtls, x509, certificate, pki, openssl]
---

TLS/mTLS(귀찮으니 tls라고 하겠다)를 크게 암호화/인증 두 가지 파트로 나누어서 살펴봤다. 암호화 파트는 지적 호기심 해결을 위해 간단히 봤고, 인증 파트는 주로 사용하게 될 부분이라 자세히 보려고 한다.

암호화 파트에서 건질 만한 건, TLS 1.3에서 `CertificateVerify`(자격증명)를 위해 개인키로 서명하는 내용이 해당 세션의 transcript인데, 여기에는 암호화에 사용된 서로의 난수가 포함되기 때문에 자격증명의 유효성을 확인할 수 있다는 점. 공격자가 자격증명을 탈취해서 재사용하더라도 단일 세션 내에서만 유효하기 때문에 위험하지 않다. (정말 하나도 안 위험할까??)

인증 파트에서는 자격증명 + 인증서 체인이 trust store까지 이어지는 검증 체인을 살펴봤다. 사설 CA에서 발급한 인증서를 위해 trust store를 사설로 마운트하는 방법도 살펴봤다.

이번에는 그렇게 인증한 인증서에서 건질 만한 정보는 무엇인지, 인증서가 포함하고 있는 정보들과 그 활용은 어떠한지 알아보자.

우선 인증서가 어떻게 생겨먹었는지 봐야겠지?

```
openssl s_client -connect www.google.com:443 -servername www.google.com -showcerts </dev/null > cert_google.com
```

이렇게 `cert_google.com` 파일에 `www.google.com`의 인증서 체인을 받아왔다. 그래. 인증서는 이렇게 아무나 받아올 수 있는 내용이다. **인증서 검증이 꼼꼼해야 하는 이유**다.

```
---
Certificate chain
 0 s:CN = www.google.com
   i:C = US, O = Google Trust Services, CN = WE2
   a:PKEY: id-ecPublicKey, 256 (bit); sigalg: ecdsa-with-SHA256
   v:NotBefore: Nov  3 08:29:37 2026 GMT; NotAfter: Jan 26 08:29:36 2027 GMT
-----BEGIN CERTIFICATE-----
MIIDezCCAyGgAwIBAgIRAMM1JZXfH0X...
-----END CERTIFICATE-----
 1 s:C = US, O = Google Trust Services, CN = WE2
   i:C = US, O = Google Trust Services LLC, CN = GTS Root R4
   a:PKEY: id-ecPublicKey, 256 (bit); sigalg: ecdsa-with-SHA384
   v:NotBefore: Dec 13 09:00:00 2023 GMT; NotAfter: Feb 20 14:00:00 2029 GMT
-----BEGIN CERTIFICATE-----
MIICnjCCAiWgAwIBAgIQf/Mta0CdFdWWW...
-----END CERTIFICATE-----
 2 s:C = US, O = Google Trust Services LLC, CN = GTS Root R4
   i:C = BE, O = GlobalSign nv-sa, OU = Root CA, CN = GlobalSign Root CA
   a:PKEY: id-ecPublicKey, 384 (bit); sigalg: RSA-SHA256
   v:NotBefore: Nov 15 03:43:21 2023 GMT; NotAfter: Jan 28 00:00:42 2028 GMT
-----BEGIN CERTIFICATE-----
MIIDejCCAmKgAwIBAgIQf+UwvzMTQ77...
-----END CERTIFICATE-----
---
Server certificate
subject=CN = www.google.com
issuer=C = US, O = Google Trust Services, CN = WE2
---
No client certificate CA names sent
Peer signing digest: SHA256
Peer signature type: ECDSA
Server Temp Key: X25519, 253 bits
---
SSL handshake has read 2778 bytes and written 396 bytes
Verification: OK
---
New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384
Server public key is 256 bit
Secure Renegotiation IS NOT supported
Compression: NONE
Expansion: NONE
No ALPN negotiated
Early data was not sent
Verify return code: 0 (ok)
---
```

```
-----BEGIN CERTIFICATE-----
MIIDezCCAyGgAwIBAgIRAMM1JZXfH0X... (생략)
-----END CERTIFICATE-----
```

이 부분은 실제 인증서 원본이다. 위쪽의 읽을 수 있는 부분은 인증서 원본을 요약한 형태로 보면 된다. 인증서 원본 부분을 빼고 보면, 요약된 내용으로 인증서 체인을 확인할 수 있다.

```
Certificate chain
 0 s:CN = www.google.com
   i:C = US, O = Google Trust Services, CN = WE2
   a:PKEY: id-ecPublicKey, 256 (bit); sigalg: ecdsa-with-SHA256
   v:NotBefore: Nov  3 08:29:37 2026 GMT; NotAfter: Jan 26 08:29:36 2027 GMT
1 s:C = US, O = Google Trust Services, CN = WE2
   i:C = US, O = Google Trust Services LLC, CN = GTS Root R4
   a:PKEY: id-ecPublicKey, 256 (bit); sigalg: ecdsa-with-SHA384
   v:NotBefore: Dec 13 09:00:00 2023 GMT; NotAfter: Feb 20 14:00:00 2029 GMT
2 s:C = US, O = Google Trust Services LLC, CN = GTS Root R4
   i:C = BE, O = GlobalSign nv-sa, OU = Root CA, CN = GlobalSign Root CA
   a:PKEY: id-ecPublicKey, 384 (bit); sigalg: RSA-SHA256
   v:NotBefore: Nov 15 03:43:21 2023 GMT; NotAfter: Jan 28 00:00:42 2028 GMT
```

앞의 0, 1, 2는 depth로 생각하면 된다. Server - Intermediate - Root 순. Root CA를 서버가 보내주지는 않고 trust store에서 꺼내 쓴다고 했는데, depth 2를 보면 GTS Root R4의 인증서를 보내준 게 보인다. GTS Root R4는 비교적 최신이라 오래된 장비의 trust store에는 이 CA 인증서가 없을 수 있고, 오래전부터 널리 사용된 GlobalSign Root CA로 사용될 수 있도록 체인 인증서를 하나 더 보내준 것이다.

![www.google.com 인증서 체인](/assets/img/posts/tls-certificate-contents/cert-chain.svg){: w="960" h="690" }
_앞 인증서의 i와 다음 인증서의 s가 글자 하나 틀리지 않고 일치하며 체인이 이어진다_

![trust store에 따라 달라지는 체인 경로](/assets/img/posts/tls-certificate-contents/trust-paths.svg){: w="960" h="560" }
_GTS Root R4가 없는 오래된 장비도 depth 2를 따라 GlobalSign Root CA까지 이어진다_

엥? 근데 depth 2 인증서가 GTS Root R4의 것인지는 어떻게 알았지?!에 대해서 풀어보고자 한다. (이제 진짜 시작)

요약을 보면 `s`, `i`, `a`, `v` 항목들이 있다.

| 요약 글자 | 인증서 필드 | 의미 |
|---|---|---|
| s: | Subject | 이 인증서의 주인 |
| i: | Issuer | 이 인증서를 서명한 CA |
| a: | Subject Public Key Info + Signature Algorithm | 이 인증서 주인의 공개키와 CA의 서명 방식 |
| v: | Validity (Not Before ~ Not After) | 유효기간 |

```
 0 s:CN = www.google.com
   i:C = US, O = Google Trust Services, CN = WE2
   a:PKEY: id-ecPublicKey, 256 (bit); sigalg: ecdsa-with-SHA256
   v:NotBefore: Nov  3 08:29:37 2026 GMT; NotAfter: Jan 26 08:29:36 2027 GMT
```

하나만 떼어 놓고 보자. CN, C, O 이런 게 있는데 크게 고려 안 해도 된다. OU, ST, L 이런 건 별로 안 쓰이는 듯하다. 각각 Common Name, Country, Organization, Organization Unit, State or Province, Locality라서 어디에 있는 무슨 회사냐 느낌.

CN만 그나마 쓰이는데, 형식상 쓰는 경우가 많다고 한다. 실제로는 SAN(Subject Alternative Name) 필드로 호스트 이름을 검사한다. s, i에 쓰인 필드들은 동일하다. 이 인증서의 주인은 누구이며, 인증서에 서명한 사람은 누구인가 정도의 내용. 엥? SAN은 어디 있는데요? 조금만 기다리시라.

대신, i는 보다 명확하게 작성한다. CA라는 게 어중이떠중이는 아니기 때문에 정확한 신원을 밝힌다. 중요한 건 0: i랑 1: s랑 글자 하나 틀리지 않고 일치한다는 것.

a의 PKEY는 인증서 주인의 공개키 종류를 나타낸다. 여기서는 타원곡선의 256bit 크기의 키값임을 알 수 있다. sigalg는 CA가 서명한 방식을 나타낸다.

v는 유효기간이다. 클라이언트 머신의 컴퓨터 시계로 인증서의 유효기간을 검증한다. 클라이언트 컴퓨터의 시간을 바꾸면 멀쩡한 인증서도 만료, 만료된 인증서도 유효해질 수 있으니 참고.

여기까지가 기본적인 정보들이다.

이제 요약본 말고, 찐퉁을 한번 살펴보자.

```
Certificate:
    Data:
        Version: 3 (0x2)
        Serial Number:
            c3:35:25:95:df:1f:45:d1:09:39:bb:51:04:ff:60:fe
        Signature Algorithm: ecdsa-with-SHA256
        Issuer: C = US, O = Google Trust Services, CN = WE2
        Validity
            Not Before: Nov  3 08:29:37 2026 GMT
            Not After : Jan 26 08:29:36 2027 GMT
        Subject: CN = www.google.com
        Subject Public Key Info:
            Public Key Algorithm: id-ecPublicKey
                Public-Key: (256 bit)
                pub:
                    04:9b:99:e4:c8:7c:c6:d5:92:43:ac:31:f2:f4:7a:
                    5f:bd:25:fd:5a:7f:d2:73:5b:86:d1:69:4d:5b:22:
                    1c:25:3c:43:09:00:81:b3:b4:63:51:59:7f:a2:07:
                    0d:2b:50:f7:d2:da:9b:c6:5d:8f:1c:44:c8:93:55:
                    70:27:2a:a8:fa
                ASN1 OID: prime256v1
                NIST CURVE: P-256
        X509v3 extensions:
            X509v3 Key Usage: critical
                Digital Signature
            X509v3 Extended Key Usage:
                TLS Web Server Authentication
            X509v3 Basic Constraints: critical
                CA:FALSE
            X509v3 Subject Key Identifier:
                0A:1E:05:46:AC:17:52:08:E3:F7:18:F1:6A:17:3A:0D:08:15:7A:39
            X509v3 Authority Key Identifier:
                75:BE:C4:77:AE:89:F6:44:37:7D:CF:B1:68:1F:1D:1A:EB:DC:34:59
            Authority Information Access:
                CA Issuers - URI:http://i.pki.goog/we2.crt
            X509v3 Subject Alternative Name:
                DNS:www.google.com
            X509v3 Certificate Policies:
                Policy: 2.23.140.1.2.1
            X509v3 CRL Distribution Points:
                Full Name:
                  URI:http://c.pki.goog/we2/64OUIVzpZV4.crl
            CT Precertificate SCTs:
                Signed Certificate Timestamp:
                    Version   : v1 (0x0)
                    Log ID    : 00:1A:5D:1A:1C:2D:93:75:B6:48:55:78:F8:2F:71:A1:
                                AE:6E:EF:39:7D:29:7C:8A:E3:15:7B:CA:DE:E1:A0:1E
                    Timestamp : Nov  3 09:29:38.001 2026 GMT
                    Extensions: none
                    Signature : ecdsa-with-SHA256
                                30:44:02:20:7A:90:7E:F1:25:A8:2A:A7:DA:4F:B6:03:
                                45:01:02:24:E2:42:FC:A0:3E:27:36:F2:C7:EB:BB:06:
                                48:20:05:95:02:20:58:A2:C5:01:1F:6D:DD:D3:9F:B7:
                                36:0C:BE:22:D8:65:7A:FF:EC:20:DE:7A:46:5B:DB:08:
                                7C:04:5D:A2:EE:FD
                Signed Certificate Timestamp:
                    Version   : v1 (0x0)
                    Log ID    : A2:81:00:18:73:4E:17:6E:1D:47:E0:95:40:F3:81:BA:
                                54:66:97:CD:63:A8:43:50:71:6E:B8:09:4E:DA:F1:0D
                    Timestamp : Nov  3 09:29:38.750 2026 GMT
                    Extensions: 00:00:05:00:36:4A:FC:95
                    Signature : ecdsa-with-SHA256
                                30:46:02:21:00:AC:C8:BA:91:40:32:B5:52:D3:8A:49:
                                6E:58:B1:D1:BF:BE:67:99:54:8A:C6:FE:BC:08:39:62:
                                00:C8:29:DD:2F:02:21:00:BA:FF:39:2F:E5:02:42:F0:
                                C6:58:93:36:75:F4:28:E4:F4:A9:C1:D2:7E:28:EA:14:
                                FB:EF:0C:11:25:4B:91:1D
    Signature Algorithm: ecdsa-with-SHA256
    Signature Value:
        30:45:02:21:00:d8:01:fc:76:6e:d8:e0:2a:23:c1:d5:e1:85:
        e3:5f:ff:3a:e9:5c:ef:75:92:fe:78:1d:13:fa:7c:54:bf:db:
        38:02:20:2b:08:09:1d:21:ff:fe:99:93:ce:6a:33:ea:62:36:
        2c:fd:4c:e1:5a:b9:c0:30:a7:f1:20:50:dc:3b:7d:3f:dd
```

![인증서 원본 필드와 요약의 대응](/assets/img/posts/tls-certificate-contents/cert-anatomy.svg){: w="960" h="660" }
_요약의 s, i, a, v는 원본의 Subject, Issuer, Subject Public Key Info + Signature Algorithm, Validity에서 왔다_

#### Serial Number

CA가 이 인증서에 붙인 일련번호다. 같은 CA 안에서 절대로 겹치지 않고, 폐기할 때 이 번호를 쓴다고 한다.

#### Subject Public Key Info

a 요약에서 알고리즘 방식을 보여줬다면, 여기서는 public key 전체를 다 보여준다.

#### X509v3 extensions

이게 내가 필요한 부분이다. X509v3은 "버전 3에서 정의된 ..."이라는 prefix다. 구글 인증서에서 사용된 확장들을 먼저 살펴보자.

첫 번째에 critical 태그가 붙어 있다. 이 확장 필드를 이해하지 못하는 프로그램은 인증서를 거부해야 한다는 의미다. 안 붙은 확장은 모르면 무시해도 된다.

솔직히 하나하나 뜯어보기엔.. 사설 PKI + mTLS에서 필요한 게 무엇인가를 기준으로 몇 가지 뽑아봤다.

|  | 서버 인증서 | 클라이언트 인증서 | CA 인증서 |
|---|---|---|---|
| Basic Constraints | CA: False | CA: False | CA: True |
| Key Usage | Digital Signature | Digital Signature | Certificate Sign, CRL Sign |
| EKU | serverAuth | clientAuth |  |
| SAN | 서버 호스트명/IP | 선택. 신원증명 mTLS면 넣기 | X |
| 누구세요 | SAN으로 | 할래 말래 SAN?/CN? |  |
| 수명 | 짧게 | 짧게 | 길게 |

Basic Constraints는 이 인증서 주인이 CA인가? 다른 인증서에 서명을 해 줄 수 있는가? 여부다. CA: True인 인증서의 개인키가 털리면 그 CA를 믿는 클라이언트들한테 마음껏 구라를 칠 수 있어서 CA를 분리해 두는 게 좋다.

KU & EKU는 이 인증서를 어떤 용도로 활용해도 되는가를 나타낸다. 둘이 살짝 다른데, 둘의 조합식이 따로 있어서.. 그냥 묶어서 보자.

**SAN**은 CN 대신 쓰이는 진또배기 누구세요 정보이다. 예전엔 SAN이 없으면 CN으로 대신 검사했지만, 지금은 브라우저(Chrome 58+)도 Go(1.15+)도 CN을 아예 안 보고 SAN만 검사한다. CN은 하나밖에 못 담아서 `example.com`과 `www.example.com`을 한 인증서로 담을 수 없다. 근데 SAN은 여러 개 담을 수 있다. CN은 타입 없이 그냥 문자열인데, SAN은 DNS, IP, URI, email로 어떤 타입인지 담을 수 있다. 이 정도만 알고 넘어가자.

![CN과 SAN 비교](/assets/img/posts/tls-certificate-contents/cn-vs-san.svg){: w="960" h="440" }
_CN은 문자열 하나, SAN은 타입이 붙은 여러 개_

인증서 검증은 TLS 라이브러리가 한다지만, 특히 mTLS의 클라이언트 신원 파악은 서버가 직접 꺼내서 해석해야 되는 부분이다. 전달받은 인증서가 진또배기인 건 라이브러리가 검증해 줬으니 인증서 내용은 믿어도 되지만, "인증서의 어떤 부분을 신원으로 써먹을래?"는 따로 결정해야 하는 부분.

![mTLS 클라이언트 신원 확인의 역할 분담](/assets/img/posts/tls-certificate-contents/mtls-identity.svg){: w="960" h="380" }
_검증은 TLS 라이브러리가, 신원 해석은 서버가 한다_

이제 신원을 꺼내 보고 하는 과정에서 앞에 프록시가 붙어 있으면 또 달라지는 부분이 있다. 수명 관리 부분과 사설 mTLS PKI의 구성에 대해서는 다음에 더 알아보자.
