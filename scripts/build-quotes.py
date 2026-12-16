# 명언 목록 생성·원문 대조 스크립트. TEXTS 폴더에 구텐베르크/위키문헌 원문(.txt)을 받아둔 뒤 실행.
import json,re,sys
import os
T=os.environ.get('TEXTS','texts/')
def norm(s): return re.sub(r'\s+',' ',re.sub(r'\[[A-Z]\]','',s).replace('​','').replace('\r',' ').replace('_','').replace('’',"'").replace('‘',"'")).strip()
G=lambda n:f'https://www.gutenberg.org/ebooks/{n}'
W=lambda n:f'https://en.wikisource.org/wiki/Moral_letters_to_Lucilius/Letter_{n}'
MA=('마르쿠스 아우렐리우스','pg15877.txt',G(15877),'George Long 영역')
EP=('에픽테토스','pg45109.txt',G(45109),'T. W. Higginson 영역')
MO=('미셸 드 몽테뉴','pg3600.txt',G(3600),'Charles Cotton 영역')
PA=('블레즈 파스칼','pg18269.txt',G(18269),'W. F. Trotter 영역')
KJ=('성경','pg10.txt',G(10),'King James Version')
TH=('헨리 데이비드 소로','pg205.txt',G(205),None)
LE=('레오나르도 다빈치','pg5000.txt',G(5000),'J. P. Richter 영역')
GI=('칼릴 지브란','pg58585.txt',G(58585),None)
SOA=('소크라테스','pg1656.txt',G(1656),'Benjamin Jowett 영역')
SOP=('소크라테스','pg1658.txt',G(1658),'Benjamin Jowett 영역')
KE=('토마스 아 켐피스','pg1653.txt',G(1653),'William Benham 영역')
SH=('윌리엄 셰익스피어','pg1522.txt',G(1522),None)
HA=('윌리엄 셰익스피어','pg1524.txt',G(1524),None)
FR=('벤저민 프랭클린','pg43855.txt',G(43855),None)
CO=('공자','pg4094.txt',G(4094),None)
def SE(n): return ('세네카',f'seneca{n}.txt',W(n),'R. M. Gummere 영역')
Q=[
(MA,'『명상록』 4권 17절','Do not act as if thou wert going to live ten thousand years. Death hangs over thee. While thou livest, while it is in thy power, be good.','만 년을 살 것처럼 행동하지 마라. 죽음이 머리 위에 걸려 있다. 살아 있는 동안, 할 수 있는 동안 선하게 살아라.'),
(MA,'『명상록』 2권 11절','Since it is possible that thou mayest depart from life this very moment, regulate every act and thought accordingly.','지금 이 순간에도 삶을 떠날 수 있다. 그러니 모든 행동과 생각을 그에 맞게 다스려라.'),
(MA,'『명상록』 7권 56절','Consider thyself to be dead, and to have completed thy life up to the present time; and live according to nature the remainder which is allowed thee.','이미 죽었고, 지금까지로 삶을 다 마쳤다고 여겨라. 그리고 덤으로 받은 나머지는 본성에 따라 살아라.'),
(MA,'『명상록』 2권 14절','Though thou shouldest be going to live three thousand years and as many times ten thousand years, still remember that no man loses any other life than this which he now lives','삼천 년, 아니 그 만 배를 산다 해도 기억하라. 누구도 지금 사는 이 삶 말고 다른 삶을 잃지 않는다.'),
(MA,'『명상록』 2권 14절','For the present is the only thing of which a man can be deprived, if it is true that this is the only thing which he has','사람이 빼앗길 수 있는 것은 현재뿐이다. 그가 가진 것이 오직 현재이기 때문이다.'),
(MA,'『명상록』 3권 10절','every man lives only this present time, which is an indivisible point, and that all the rest of his life is either past or it is uncertain. Short then is the time which every man lives','사람은 누구나 지금이라는 한 점만을 산다. 나머지는 이미 지나갔거나 알 수 없다. 그러니 사람이 사는 시간은 짧다.'),
(MA,'『명상록』 9권 35절','Loss is nothing else than change.','잃는다는 것은 변한다는 것일 뿐이다.'),
(MA,'『명상록』 2권 5절','thou wilt give thyself relief if thou doest every act of thy life as if it were the last','삶의 모든 행동을 마지막인 것처럼 하라. 그러면 마음이 가벼워진다.'),
(MA,'『명상록』 7권 69절','The perfection of moral character consists in this, in passing every day as the last','인격의 완성은 하루하루를 마지막 날처럼 보내는 데 있다.'),
(MA,'『명상록』 5권 33절','Soon, very soon, thou wilt be ashes, or a skeleton, and either a name or not even a name','곧, 아주 곧 너는 재나 뼈가 된다. 이름만 남거나, 이름조차 남지 않는다.'),
(MA,'『명상록』 2권 4절','Remember how long thou hast been putting off these things, and how often thou hast received an opportunity from the gods, and yet dost not use it.','이 일들을 얼마나 오래 미뤄 왔는지 기억하라. 기회를 몇 번이나 받고도 쓰지 않았는지도.'),
(EP,'『엥케이리디온』 21장','Let death and exile, and all other things which appear terrible, be daily before your eyes, but death chiefly; and you will never entertain an abject thought, nor too eagerly covet anything.','죽음과 추방, 두려워 보이는 모든 것을, 특히 죽음을 날마다 눈앞에 두라. 비천한 생각도, 지나친 욕심도 품지 않게 된다.'),
(EP,'『엥케이리디온』 5장','Men are disturbed not by things, but by the views which they take of things. Thus death is nothing terrible','사람을 괴롭히는 것은 일 자체가 아니라 그 일에 대한 생각이다. 그러니 죽음도 끔찍한 것이 아니다.'),
(MO,'『수상록』 1권 19장 「철학을 하는 것은 죽는 법을 배우는 것」','The premeditation of death is the premeditation of liberty; he who has learned to die has unlearned to serve.','죽음을 미리 생각하는 것은 자유를 미리 생각하는 것이다. 죽는 법을 배운 사람은 굴종하는 법을 잊는다.'),
(MO,'『수상록』 1권 19장','let death take me planting my cabbages, indifferent to him, and still less of my gardens not being finished.','죽음이 나를 데려갈 때 나는 양배추를 심고 있기를 바란다. 죽음에도, 다 못 가꾼 정원에도 마음 쓰지 않은 채로.'),
(MO,'『수상록』 1권 19장','Wherever your life ends, it is all there. The utility of living consists not in the length of days, but in the use of time; a man may have lived long, and yet lived but a little.','삶이 어디서 끝나든 그것이 전부다. 삶의 쓸모는 날의 길이가 아니라 시간을 쓰는 데 있다. 오래 살고도 조금밖에 못 살 수 있다.'),
(MO,'『수상록』 1권 19장','Let us disarm him of his novelty and strangeness, let us converse and be familiar with him, and have nothing so frequent in our thoughts as death.','죽음에게서 낯섦을 걷어 내자. 죽음과 이야기하고 친해지자. 무엇보다 자주 죽음을 생각하자.'),
(PA,'『팡세』 210','The last act is tragic, however happy all the rest of the play is; at the last a little earth is thrown upon our head, and that is the end for ever.','연극의 나머지가 아무리 즐거워도 마지막 막은 비극이다. 끝내 흙 한 줌이 머리 위에 뿌려지고, 그것으로 영원히 끝이다.'),
(PA,'『팡세』 172','So we never live, but we hope to live; and, as we are always preparing to be happy, it is inevitable we should never be so.','우리는 결코 살지 않고, 살기를 바랄 뿐이다. 늘 행복해질 준비만 하니 끝내 행복할 수 없다.'),
(KJ,'구약 「시편」 90편 12절','So teach us to number our days, that we may apply our hearts unto wisdom.','우리에게 우리 날을 세는 법을 가르쳐 주소서. 그리하여 지혜로운 마음을 얻게 하소서.'),
(KJ,'구약 「전도서」 3장 1~2절','A time to be born, and a time to die','모든 일에는 때가 있다. 태어날 때가 있고, 죽을 때가 있다.'),
(KJ,'구약 「전도서」 9장 10절','Whatsoever thy hand findeth to do, do it with thy might; for there is no work, nor device, nor knowledge, nor wisdom, in the grave, whither thou goest.','네 손이 할 일을 찾거든 힘을 다해 하라. 네가 갈 무덤에는 일도, 계획도, 지식도, 지혜도 없다.'),
(KJ,'신약 「야고보서」 4장 14절','For what is your life? It is even a vapour, that appeareth for a little time, and then vanisheth away.','너희 생명이 무엇이냐? 잠깐 보이다가 사라지는 안개일 뿐이다.'),
(KJ,'구약 「전도서」 7장 2절','It is better to go to the house of mourning, than to go to the house of feasting: for that is the end of all men; and the living will lay it to his heart.','잔칫집보다 초상집에 가는 것이 낫다. 모든 사람의 끝이 거기 있으니, 산 사람은 그것을 마음에 새긴다.'),
(TH,'『월든』 「어디서 무엇을 위해 살았나」','I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.','내가 숲으로 간 것은 깨어 있는 삶을 살고 싶어서였다. 삶의 본질만 마주하고, 죽을 때 내가 살지 않았음을 깨닫지 않으려고.'),
(TH,'『월든』 「경제」','As if you could kill time without injuring eternity.','영원을 해치지 않고도 시간을 죽일 수 있다는 듯이.'),
(TH,'『월든』 「어디서 무엇을 위해 살았나」','If we are really dying, let us hear the rattle in our throats and feel cold in the extremities; if we are alive, let us go about our business.','정말 죽어 가고 있다면 목의 가르랑 소리를 듣고 손발의 냉기를 느끼자. 살아 있다면 우리 일을 하러 가자.'),
(TH,'『월든』 「어디서 무엇을 위해 살았나」','Time is but the stream I go a-fishing in.','시간은 내가 낚시하러 가는 시냇물일 뿐이다.'),
(LE,'『레오나르도 다빈치 노트』 1173','As a day well spent procures a happy sleep, so a life well employed procures a happy death.','잘 보낸 하루가 단잠을 주듯, 잘 쓴 삶은 행복한 죽음을 준다.'),
(LE,'『레오나르도 다빈치 노트』 1174','Life if well spent, is long.','잘 쓴 삶은 길다.'),
(LE,'『레오나르도 다빈치 노트』 1174','The water you touch in a river is the last of that which has passed, and the first of that which is coming. Thus it is with time present.','강에서 손에 닿는 물은 지나간 물의 마지막이자 다가올 물의 처음이다. 지금이라는 시간도 그렇다.'),
(GI,'『예언자』 「죽음에 대하여」','For what is it to die but to stand naked in the wind and to melt into the sun?','죽는다는 것은 바람 속에 벌거벗고 서서 햇살 속으로 녹아드는 것 말고 무엇이겠는가?'),
(GI,'『예언자』 「죽음에 대하여」','For life and death are one, even as the river and the sea are one.','삶과 죽음은 하나다. 강과 바다가 하나이듯.'),
(SOA,'플라톤 『소크라테스의 변론』','The hour of departure has arrived, and we go our ways—I to die, and you to live. Which is better God only knows.','떠날 시간이 왔다. 나는 죽으러, 여러분은 살러 간다. 어느 쪽이 나은지는 신만이 안다.'),
(SOA,'플라톤 『소크라테스의 변론』','the unexamined life is not worth living','돌아보지 않는 삶은 살 가치가 없다.'),
(SOP,'플라톤 『파이돈』','the true philosophers, Simmias, are always occupied in the practice of dying, wherefore also to them least of all men is death terrible.','참된 철학자는 늘 죽는 연습을 한다. 그래서 그들에게 죽음은 누구보다 덜 두렵다.'),
(KE,'『그리스도를 본받아』 1권 23장 「죽음에 대한 묵상」','If to-day thou art not ready, how shalt thou be ready to-morrow? To-morrow is an uncertain day; and how knowest thou that thou shalt have a to-morrow?','오늘 준비되지 않았다면 내일은 어떻게 준비하겠는가? 내일은 불확실하다. 네게 내일이 있을지 어떻게 아는가?'),
(KE,'『그리스도를 본받아』 1권 23장','What doth it profit to live long, when we amend so little?','이토록 조금밖에 고치지 못한다면, 오래 사는 것이 무슨 소용인가?'),
(SH,'『줄리어스 시저』 2막 2장','Cowards die many times before their deaths; The valiant never taste of death but once.','겁쟁이는 죽기 전에 여러 번 죽는다. 용감한 사람은 죽음을 단 한 번 맛볼 뿐이다.'),
(HA,'『햄릿』 5막 2장','if it be not now, yet it will come. The readiness is all.','지금이 아니라도 언젠가는 온다. 준비가 전부다.'),
(FR,'『부자가 되는 길』 (「가난한 리처드」)','dost thou love life? then do not squander time, for that is the stuff life is made of','삶을 사랑하는가? 그렇다면 시간을 낭비하지 마라. 삶은 시간으로 이루어져 있다.'),
(CO,'『논어』 「선진」 11장','未知生、焉知死','삶도 아직 모르는데 어찌 죽음을 알겠는가.'),
(SE(1),'『루킬리우스에게 보내는 편지』 1번 「시간을 아끼는 것에 대하여」','What man can you show me who places any value on his time, who reckons the worth of each day, who understands that he is dying daily?','자기 시간에 값을 매기고, 하루의 가치를 헤아리며, 자신이 날마다 죽어 가고 있음을 아는 사람이 어디 있는가?'),
(SE(1),'『루킬리우스에게 보내는 편지』 1번','hold every hour in your grasp. Lay hold of to-day\'s task, and you will not need to depend so much upon to-morrow\'s. While we are postponing, life speeds by.','모든 시간을 손에 쥐어라. 오늘 일을 붙잡으면 내일에 덜 기대게 된다. 미루는 사이에 삶은 지나가 버린다.'),
(SE(1),'『루킬리우스에게 보내는 편지』 1번','Nothing, Lucilius, is ours, except time.','우리 것은 아무것도 없다. 오직 시간뿐이다.'),
(SE(12),'『루킬리우스에게 보내는 편지』 12번','every day ought to be regulated as if it closed the series, as if it rounded out and completed our existence.','하루하루를, 그날로 삶이 끝나고 완성되는 것처럼 다스려야 한다.'),
(SE(101),'『루킬리우스에게 보내는 편지』 101번','Let us postpone nothing. Let us balance life\'s account every day.','아무것도 미루지 말자. 날마다 삶의 장부를 결산하자.'),
(SE(101),'『루킬리우스에게 보내는 편지』 101번','One who daily puts the finishing touches to his life is never in want of time.','날마다 자기 삶을 마무리 짓는 사람은 결코 시간이 모자라지 않다.'),
(SE(93),'『루킬리우스에게 보내는 편지』 93번','We should strive, not to live long, but to live rightly','오래 살려고 애쓰지 말고, 바르게 살려고 애써라.'),
(SE(93),'『루킬리우스에게 보내는 편지』 93번','A life is really long if it is a full life','삶이 충만하다면, 그 삶은 정말로 긴 것이다.'),
]
out=[];bad=0
for (author,f,url,tr),src,orig,ko in Q:
    t=norm(open(T+f,encoding='utf-8',errors='ignore').read())
    if norm(orig) not in t: print('NOT FOUND',author,src,orig[:50]); bad+=1
    q={'ko':ko,'original':orig,'lang':'zh' if author=='공자' else 'en','author':author,'source':src,'url':url}
    if tr: q['translation']=tr
    out.append(q)
print(len(out),'quotes', bad,'missing', 'max ko', max(len(q['ko']) for q in out))
if bad: sys.exit(1)
json.dump(out,open('data/quotes.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
