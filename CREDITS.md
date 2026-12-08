# 동현전™: 출처·이용 안내

동현전은 격자 위 턴제 전술 게임 장르에서 영감을 받은 비상업적 취미 작품이다. 닌텐도·인텔리전트 시스템즈와 관계가 없고, 그 회사들의 승인도 받지 않았다. 원작의 도트 그림, 이름, 지도, 음악은 한 점도 쓰지 않았다.

## 참고한 것

- 피해표는 원작 2편(Black Hole Rising)의 값에 맞췄다. 원작 2편에 없는 스텔스기·항공모함·블랙보트의 가격·이동·연료·탄약·사거리는 [AWBW 병종표](https://awbw.amarriner.com/units.php), 피해 값은 [AWBW 피해표](https://awbw.amarriner.com/damage.php)를 따랐다. 은폐·탑재 규칙은 [AWBW 위키 Stealth](https://awbw.fandom.com/wiki/Stealth)·[Carrier](https://awbw.fandom.com/wiki/Carrier) 항목을 참고했다. 블랙보트의 수리·탑승 규칙은 [AWBW 위키 Black Boat](https://awbw.fandom.com/wiki/Black_Boat)와 [Wars Wiki Black Boat](https://warswiki.org/wiki/Black_Boat) 항목을 참고했다. 그림은 새로 그렸다.
- 푸른달 사령부 지휘관 6–9의 능력 수치는 원작 2편 블루문 지휘관 네 명의 능력을 [AWBW 지휘관표](https://awbw.amarriner.com/co.php)로 확인해 따랐다. 이름·성격·대사·얼굴은 새로 지었다.
- 지도 설계 원칙(회전 대칭, 한쪽 공장 3곳 안팎, 생산 기지 앞 본부)은 [AWBW 위키의 Design Maps](https://awbw.fandom.com/wiki/Design_Maps)를 읽고 참고했다. 지도 자체는 베끼지 않았다.

## 동현전이 새로 만든 것

- 지도 28종, 지휘관 9명의 이름·성격·대사와 붉은별 사령부 1–5의 능력, 병종 이름, 동현AI™의 판단 규칙, 모든 도트 그림(지형·건물·유닛), 동현랭 출전 규약, 예제, 문서.
- 동현랭 실행기(`src/donghyun.js`)는 [동현랭 저장소](https://github.com/Raspberry-Kim/donghyun-lang)의 v1.55을 고치지 않고 썼다.

## 승리 팡파르

- 선율은 에드워드 엘가의 「위풍당당 행진곡」 1번(Op. 39 No. 1, 1901년 작곡·출판)의 트리오 첫 줄이다. 악보는 공공 영역이다([IMSLP의 작품 면](https://imslp.org/wiki/Pomp_and_Circumstance_March_No.1,_Op.39_No.1_(Elgar,_Edward))).
- 녹음이나 연주 음원을 쓰지 않았다. 음높이와 박자를 `src/sfx.js`에 적고 브라우저에서 합성한다. 조는 마지막 재현부의 D장조이고 빠르기와 악기 배치는 동현전이 정했다.
- 음을 대조한 악보: [G Major Music Theory의 쉬운 편곡](https://gmajormusictheory.org/Freebies/Level4/4Pomp/4Pomp.pdf), [IMSLP의 피아노 편곡](https://s9.imslp.org/files/imglnks/usimg/b/b7/IMSLP833625-PMLP898174-Elgar_Nacar_Pomp_and_Circumstance_1.pdf), [Hymnary의 선율 기록](https://hymnary.org/tune/land_of_hope_and_glory_elgar).

## 이용 조건

- **앱 코드·문서·그림:** MIT ([LICENSE](LICENSE)). 저작권 © 2026 김동현.
- **동현랭 실행기:** MIT ([licenses/DONGHYUN-MIT.txt](licenses/DONGHYUN-MIT.txt)).
- **글꼴:** Black Han Sans, Nanum Gothic Coding, Pretendard — SIL Open Font License 1.1 ([licenses](licenses/)).
- **띠의 ‘맅’ 글자:** 검은고딕에 없는 글자라, 같은 글꼴의 ㄹ·ㅣ·ㅌ 윤곽을 모아 만든 한 글자짜리 글꼴을 [동현맅](https://github.com/Raspberry-Kim/donghyun-lab25)에서 가져왔다(`fonts/DonghyunRit-Display.woff2`, SIL Open Font License 1.1).
