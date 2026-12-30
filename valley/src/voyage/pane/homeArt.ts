import type {Drawings,Motion} from './sketch.ts';

// Parts of a single moving object share a hinge and the same phase.
const hinge=(motion:Motion,x:number,y:number,offset=0)=>({motion,pivot:[x,y] as [number,number],offset});
const leftStar=hinge('swing',58,65),rightStar=hinge('swing',143,65,.52);
const feather=hinge('nod',109,100);
const bowl:Drawings['mark']=[
  {d:'M69 141L67 154Q97 163 130 154L128 141',fill:'blue',paint:.4,width:4},
  {d:'M24 73C30 171 166 171 175 73Q100 93 24 73Z',fill:'sky',paint:.36},
  {d:'M29 89Q52 97 75 97M126 97Q151 96 170 89',width:3.5,ink:'sky'},
  {d:'M100 94C94 106 85 112 87 121C89 136 113 134 113 119Q113 113 100 94Z',fill:'gold',paint:.6,ink:'gold',width:4},
];
const cracker=hinge('nod',99,81);
const letter=hinge('nod',111,85);
const rolling=hinge('swing',103,105);
const sun=hinge('pulse',125,96);
const capturedTail=hinge('swing',94,140);
const tail=hinge('flick',87,140);
const curtainTail=hinge('nod',77,128);
const whiteTip=hinge('nod',129,147);
const foxLeft=hinge('nod',100,96),foxRight=hinge('nod',100,96,1.2);

export const homeArt={
  milu:{
    mark:[
      'M82 46C71 14 108 4 117 30',
      {d:'M59 82C57 123 75 144 95 155Q99 165 104 155C129 140 144 113 141 82',fill:'gold',paint:.24},
      {d:'M49 74C53 34 143 32 151 73Q153 81 145 81Q101 75 56 82Q47 83 49 74Z',fill:'dye',paint:.3},
      {d:'M69 66L81 54L97 68L113 52L129 65M104 43Q115 26 134 31Q130 45 111 44',width:3.5,ink:'gold'},
      {...leftStar,d:'M58 65Q38 68 34 94M34 94Q36 104 46 107Q36 110 33 122Q30 110 21 107Q31 105 34 94Z',width:3.5,ink:'gold',fill:'gold',paint:.5},
      {...rightStar,d:'M143 65Q165 64 165 86M165 86Q168 96 178 98Q168 101 165 113Q162 101 153 98Q163 96 165 86Z',width:3.5,ink:'gold',fill:'gold',paint:.5},
      {d:'M100 90L107 103L122 105L111 116L113 131L100 124L86 131L89 116L78 105L93 103Z',ink:'gold',fill:'gold',paint:.56,width:4,...hinge('pulse',100,111)},
      {d:'M71 93L72 100M43 133L43 134M155 125L155 126',width:5},
    ],
    a:[
      {d:'M27 114Q24 102 36 96Q33 82 49 81Q49 67 65 70C74 37 94 36 111 59C122 74 108 82 99 71L92 64Q87 66 83 83C93 99 85 127 61 141Z',fill:'rose'},
      {d:'M106 52Q125 42 135 71Q149 67 151 82Q166 83 164 96Q177 102 173 114L138 141C120 133 109 116 115 87L115 73',fill:'rose'},
      'M107 77Q95 98 84 82',
      {d:'M36 96L47 100M49 81L60 86M65 70L73 75M164 96L154 101M151 82L140 86M135 71L127 76',width:4},
      {d:'M16 124Q19 113 30 112L64 141Q62 154 50 160Q27 151 16 124ZM150 160Q138 154 136 141L170 112Q181 113 184 124Q173 151 150 160Z',fill:'dye',paint:.28},
      {d:'M29 124L26 129M41 134L37 140M52 144L48 150M171 124L174 129M159 134L163 140M148 144L152 150',width:3,ink:'gold'},
      {d:'M52 21Q55 35 68 37Q55 39 52 54Q49 40 36 37Q49 34 52 21Z',ink:'gold',fill:'gold',paint:.4,width:3.5,...hinge('spark',52,37)},
      {d:'M150 32Q153 43 164 45Q153 47 150 58Q147 47 136 45Q147 43 150 32ZM130 24L130 25',ink:'gold',fill:'gold',paint:.45,width:4,...hinge('spark',150,45,.64)},
    ],
    b:[
      {d:'M100 19Q118 33 142 35Q147 88 100 114Q52 89 58 35Q81 33 100 19Z',ink:'gold',fill:'gold',paint:.16},
      {d:'M100 94C74 92 76 68 87 56Q88 65 94 67Q104 58 99 40C126 61 126 89 100 94Z',fill:'rose',paint:.48,width:4,...hinge('pulse',100,72)},
      {d:'M96 86Q95 79 103 73Q108 80 105 85',ink:'gold',width:5,...hinge('pulse',100,72)},
      {d:'M59 146Q33 129 26 106L16 67C14 52 29 50 33 65L44 93Q50 82 61 92L87 115Q97 123 96 139M141 146Q167 129 174 106L184 67C186 52 171 50 167 65L156 93Q150 82 139 92L113 115Q103 123 104 139',fill:'rose'},
      'M31 60C30 46 42 46 45 56L53 88M169 60C170 46 158 46 155 56L147 88M44 93Q42 98 48 104L63 120M156 93Q158 98 152 104L137 120',
      {d:'M54 148Q74 139 95 139L97 159L61 166ZM146 148Q126 139 105 139L103 159L139 166Z',fill:'dye',paint:.3,width:4},
      {d:'M31 27L38 33M57 16L60 23M169 27L162 33M143 16L140 23',ink:'gold',width:4,...hinge('spark',100,29)},
    ],
  },
  serenna:{
    mark:[
      {d:'M28 159Q103 145 170 158M148 154Q159 131 182 139Q171 155 148 154',ink:'sky',fill:'mint',width:4},
      {d:'M83 140L78 151L68 155M114 140L117 152L107 155',ink:'gold',width:4},
      {d:'M65 127Q38 133 17 100Q36 106 56 100',fill:'blue',paint:.3},
      {d:'M49 111C67 94 67 50 110 48C141 45 156 70 153 96C149 146 80 158 49 111Z',fill:'dye'},
      {d:'M149 87C119 83 102 94 91 119Q87 131 94 141C129 144 157 121 149 87Z',ink:'rose',fill:'rose',paint:.55,width:3.5},
      {d:'M102 84Q102 114 65 113Q74 79 102 84Z',fill:'sky',width:4},
      {d:'M79 102L87 97M151 73L174 80L154 87Z',fill:'gold',ink:'gold',paint:.55,width:4},
      {d:'M127 72L127 76',width:9,...hinge('blink',127,74)},
      {d:'M111 82L116 81',ink:'rose',width:5},
      {d:'M104 40Q86 32 72 16Q74 46 99 48L112 47Q134 45 139 16Q122 33 104 40Z',ink:'sky',fill:'milk',paint:.29,width:4},
      {d:'M104 45L96 35L105 19L114 35Z',fill:'blue',paint:.6,width:4},
    ],
    a:[
      {d:'M80 51V19M48 30H116L101 19M116 30L101 41M48 30L38 20M48 30L38 41',ink:'gold',width:4,...hinge('nod',80,51)},
      {d:'M30 103L55 78L80 64L106 78L129 103V153Q79 158 29 153Z',fill:'dye'},
      {d:'M16 96L47 65L80 48L114 65L142 95L131 106L106 78L80 64L55 78L28 106Z',fill:'blue',paint:.35},
      {d:'M54 153L54 114L105 113V154M55 115L104 153M104 115L55 153',width:4.5},
      {d:'M70 101V86L89 85V101Z',ink:'gold',fill:'gold',paint:.58,width:4},
      {d:'M168 159Q159 119 163 86M162 100Q144 95 148 81Q163 84 162 100M163 89Q182 85 181 70Q164 71 163 89M164 77Q153 62 167 52Q176 65 164 77',ink:'gold',fill:'gold',paint:.35,width:3.5,...hinge('nod',168,159)},
      {d:'M145 160Q151 131 145 116M147 134Q132 129 135 115Q149 120 147 134M147 124Q162 119 160 106Q146 110 147 124',ink:'gold',fill:'gold',paint:.38,width:3.5,...hinge('nod',145,160,.45)},
    ],
    b:[
      'M68 137C56 128 44 120 36 106L18 80C11 66 27 59 37 69L54 86L45 38C43 24 60 21 65 35L76 71L75 25C76 9 95 9 96 26L99 64L106 30C109 15 128 19 126 35L120 69L134 46C143 32 157 42 151 55L146 64M136 107Q134 126 123 137',
      {d:'M63 138Q94 131 129 139L127 161Q95 166 65 160Z',fill:'dye',paint:.36},
      {d:'M84 149L95 143L106 149L95 156Z',ink:'sky',fill:'sky',paint:.45,width:3},
      {...feather,d:'M82 112Q81 85 109 76L111 87Q126 65 170 61Q167 83 153 92L136 95L145 101Q122 122 82 112Z',fill:'sky',paint:.36},
      {...feather,d:'M66 124Q103 103 143 80M106 103L104 94M125 92L135 93',ink:'sky',width:3.5},
    ],
  },
  frog:{
    mark:[
      {d:'M24 73Q29 65 43 64M158 64Q172 65 175 73',width:4},
      {...cracker,d:'M44 78Q37 68 46 58Q41 44 56 40Q58 24 74 27Q84 12 98 21Q110 12 122 25Q139 20 142 39Q158 41 155 55Q168 66 156 77',ink:'gold',fill:'gold',paint:.37},
      {...cracker,d:'M60 56L65 53M75 39L80 41M103 34L105 32M124 38L129 41M137 61L142 57',ink:'gold',width:4},
      {d:'M79 56V60M118 56V60',width:7,...hinge('blink',99,58)},
      {d:'M90 63Q99 72 108 63',width:3.5},
      ...bowl,
    ],
    a:[
      {d:'M86 47Q72 35 59 46Q41 41 36 56Q17 62 24 79Q11 91 23 104Q20 121 38 126Q40 140 56 140Q69 156 86 141Q107 146 112 132L94 118L106 102L85 92L97 72L81 64Z',fill:'gold',paint:.33},
      {d:'M115 37Q133 28 142 41Q162 38 164 56Q182 58 179 76Q191 89 178 103Q181 124 160 124Q157 140 142 135L125 121L137 105L116 95L128 75L112 67Z',fill:'gold',paint:.33},
      {d:'M44 65L50 61M66 72L71 75M45 86L41 93M60 107L68 104M77 129L82 126M146 55L151 59M144 83L149 78M163 97L159 102',ink:'gold',width:5},
      {d:'M100 23L94 31L105 33ZM113 80L112 82M113 148L122 155L125 145Z',ink:'gold',width:4,fill:'gold',paint:.58,...hinge('bob',105,92)},
      {d:'M67 30L62 21M151 24L158 17M53 150L48 158M142 149L147 159',ink:'gold',width:4,...hinge('bob',100,90,.58)},
    ],
    b:[
      ...bowl,
      {d:'M22 73Q13 65 19 60Q25 56 34 57Q56 48 72 37L73 27Q99 21 126 27L127 37Q146 48 166 57Q189 56 179 71Q104 94 22 73Z',fill:'milk',paint:.21},
      {d:'M73 37Q100 42 127 37M34 58Q104 68 166 57',width:4},
      {d:'M35 43C45 34 29 31 39 21',width:3.5,ink:'sky',...hinge('bob',36,32)},
      {d:'M154 142C155 129 172 122 180 133C189 147 167 148 170 156M172 165V165.5',ink:'gold',...hinge('swing',167,145)},
    ],
  },
  mouse:{
    mark:[
      {d:'M140 59L166 55Q172 54 173 63L185 130Q186 137 179 138L53 161Q46 162 45 155L34 87',fill:'milk',paint:.14},
      'M36 91L97 119M119 116L170 59M48 157L83 113M138 101L181 135',
      {d:'M107 111C98 102 85 115 99 123L110 129Q127 111 117 108Q112 106 107 111Z',fill:'rose',ink:'rose',paint:.51,width:3.5,...hinge('pulse',107,118)},
      {d:'M31 72Q10 66 18 50C32 19 93 6 133 30Q157 45 136 62L135 76Q87 104 31 85Z',fill:'mint',paint:.29},
      {d:'M31 85Q85 86 135 74Q154 80 137 86Q80 109 31 85Z',fill:'gold',paint:.32,width:4},
      {d:'M31 72L68 71M105 67L136 62M73 54L54 51Q58 62 73 62M102 52L120 45Q118 56 103 60',ink:'gold',width:3.5},
      {d:'M74 48L101 45L103 65L76 68ZM75 49L89 57L101 46',width:3.5,fill:'milk',paint:.24},
    ],
    a:[
      {...letter,d:'M70 76L121 20Q125 16 130 21L173 65L157 81',fill:'milk',paint:.22},
      {...letter,d:'M124 21L121 61Q120 69 128 69L172 65',width:4},
      {...letter,d:'M93 63L105 51M101 69L107 63',ink:'rose',width:3.5},
      {d:'M48 72Q11 56 31 48Q53 41 88 54M40 72Q61 62 78 62M161 77L169 81',fill:'gold',width:4},
      {d:'M36 71Q104 89 169 81L167 102C192 118 166 149 124 155Q56 163 27 123Q15 107 35 93Z',fill:'mint',paint:.28},
      {d:'M35 92L82 101M121 104L167 102M86 119L63 127Q66 116 86 111M116 122L137 134Q136 123 117 115',ink:'gold',width:3.5},
      {d:'M86 99L116 102L114 124L84 120ZM85 120L101 111L114 124',fill:'milk',paint:.23,width:4},
      {d:'M45 16Q47 25 57 27Q47 29 45 38Q43 29 33 27Q43 25 45 16Z',ink:'gold',width:3.5,fill:'gold',paint:.48,...hinge('spark',45,27)},
    ],
    b:[
      {d:'M30 152L29 76C27 7 135 1 136 74L137 125Q124 126 111 131Q113 144 121 153Z',fill:'dye'},
      {d:'M17 155L17 77C15 -1 147 -9 149 71M16 155H37',width:4,ink:'sky'},
      {d:'M55 57L82 39L110 57M54 58Q81 54 111 57V92Q82 95 54 91Z',fill:'blue',paint:.42,width:4},
      {d:'M82 64C80 67 73 73 73 78C73 88 90 89 90 78Q90 74 82 64Z',fill:'gold',ink:'gold',width:3.5,paint:.6},
      {d:'M52 115A7 7 0 1 0 66 115A7 7 0 1 0 52 115Z',fill:'gold',ink:'gold',width:4,paint:.36},
      {d:'M111 131Q146 140 185 131Q175 168 130 160Q114 154 111 131Z',fill:'sky',paint:.42},
      {d:'M111 131Q147 117 185 131',fill:'gold',ink:'gold',paint:.42,width:4},
      {d:'M150 119Q156 111 150 105Q143 99 150 93M168 116C179 106 160 102 172 91',width:4,...hinge('steam',159,102)},
    ],
  },
  egg:{
    mark:[
      {d:'M38 112C15 78 54 30 92 23M112 17L120 17M165 67C186 102 151 147 114 155M99 161L91 162',width:4,ink:'sky',...hinge('nod',99,90)},
      {d:'M31 51Q15 67 16 92M167 137Q182 121 183 101',width:3.5,ink:'sky',...hinge('nod',99,90,.4)},
      {...rolling,d:'M145 49C174 92 119 168 69 136C15 103 111 1 145 49Z',fill:'gold',paint:.32},
      {...rolling,d:'M58 85Q79 114 136 122Q142 115 146 106Q93 93 71 66Q63 75 58 85Z',ink:'mint',fill:'mint',paint:.36,width:4},
      {...rolling,d:'M99 92Q76 101 89 113Q106 122 99 92Z',ink:'gold',fill:'milk',paint:.73,width:3.5},
      {...rolling,d:'M99 57L98 60M132 74L131 77',width:8},
      {...rolling,d:'M106 70Q110 80 120 77',width:3.5},
    ],
    a:[
      {...sun,d:'M88 57C111 21 157 30 164 70Q166 88 152 102Q141 76 116 86Q105 60 88 57Z',fill:'gold',ink:'gold',paint:.39},
      {...sun,d:'M120 25L119 18M90 35L83 25M152 32L157 23M172 54L183 47M176 79L183 80',ink:'gold',width:4.5},
      {...sun,d:'M112 63L112 66M140 63L140 66',width:6},
      {...sun,d:'M121 70Q126 75 131 70',width:3.5},
      {d:'M55 146C11 151 4 96 46 96C42 47 102 39 116 86Q142 75 148 102C181 97 193 144 153 147Q113 151 55 146Z',fill:'sky',paint:.3},
      {d:'M46 96Q57 94 64 102M148 102Q142 104 138 110M63 158L103 158M119 158L126 158',ink:'sky',width:4},
    ],
    b:[
      {d:'M36 136C-3 94 55 35 116 39C165 40 196 88 164 119C138 145 69 162 36 136Z',fill:'gold',paint:.34},
      {d:'M51 74C52 87 63 102 79 104Q74 84 51 74ZM80 56Q87 78 110 86Q104 64 80 56ZM114 52Q121 71 141 75Q136 57 114 52Z',ink:'gold',width:4,fill:'milk',paint:.3},
      {d:'M45 119L50 122M61 128L63 128M132 115L140 110M151 94L151 95',width:4,ink:'gold'},
      {d:'M24 55L26 53M36 42L36 41M52 33L54 34M152 145L155 144M173 139L174 139M180 123L181 122',width:5,...hinge('bob',95,98)},
      {d:'M64 24L66 24M42 26L43 26M25 36L26 37M134 158L136 157M180 149L181 148',width:3.5,...hinge('bob',95,98,.4)},
      {d:'M149 159Q153 150 160 154Q165 143 174 157Q163 160 149 159Z',fill:'milk',paint:.56,width:3},
    ],
  },
  aban:{
    mark:[
      {d:'M41 50V38Q42 33 49 34L62 35V49',fill:'gold',ink:'gold',width:4},
      {d:'M35 49H70L81 31Q84 27 90 27L122 28Q127 28 130 35L138 50L164 49Q180 48 181 63L182 131Q181 148 165 148L33 149Q18 149 18 133L19 65Q19 49 35 49Z',fill:'blue',paint:.19},
      {d:'M19 79L54 79M148 79L181 78M31 111V131Q31 137 37 137H47',ink:'blue',width:4},
      {d:'M151 60L166 60V69H151Z',fill:'milk',paint:.47,width:3.5},
      {d:'M101 48C161 49 164 139 101 141C40 140 38 49 101 48Z',fill:'sky',paint:.19},
      {d:'M67 91Q68 73 84 64M136 104Q135 113 128 119',width:3.5,ink:'sky'},
      {...capturedTail,d:'M86 138C81 111 120 110 102 93C94 87 82 98 81 85C80 70 110 65 120 86C136 112 105 118 103 141',fill:'blue',paint:.45,width:4},
      {...capturedTail,d:'M100 73Q94 80 100 90M112 99V101M100 121V122',ink:'blue',width:5},
      {d:'M46 61L46 64',width:7,ink:'rose',...hinge('spark',46,63)},
    ],
    a:[
      {d:'M35 95Q44 92 58 95Q75 98 89 95M109 94Q135 90 151 94L165 95',ink:'sky',width:4,...hinge('ripple',100,94)},
      {d:'M39 107L77 158L106 122L123 144L163 106Q98 112 39 107Z',fill:'blue',paint:.34},
      {d:'M59 134L72 128L79 137L91 131L95 135M114 132L124 126L132 132',width:3.5},
      {d:'M127 29C85 34 92 77 130 64C107 98 61 78 70 42Q83 6 127 29Z',ink:'gold',fill:'gold',paint:.4},
      {d:'M137 38Q139 49 151 51Q139 53 137 63Q135 53 125 51Q135 49 137 38Z',fill:'gold',ink:'gold',paint:.53,width:3.5,...hinge('spark',137,51)},
      {d:'M49 45L49 47M150 25L150 26M166 61L166 62',width:4.5},
      {d:'M29 77Q42 73 61 78M142 80Q158 76 171 80',ink:'sky',width:3.5},
    ],
    b:[
      {...tail,d:'M68 143C80 100 137 115 125 68C118 44 90 59 81 57C52 52 66 14 106 22C181 35 171 116 124 136Q103 144 98 155Q81 151 68 143Z',fill:'blue',paint:.35},
      {...tail,d:'M102 22Q83 33 98 55',width:4},
      {...tail,d:'M115 34Q128 31 132 43Q128 53 118 47Q110 43 115 34ZM137 69C147 59 157 76 150 83C139 91 128 77 137 69ZM115 113C124 101 140 112 131 124C121 134 108 125 115 113ZM87 132Q98 127 100 136Q95 148 85 143Q81 137 87 132Z',ink:'blue',fill:'blue',paint:.74,width:3},
      {d:'M28 59Q18 76 37 93M41 67Q37 76 48 83',ink:'gold',width:4,...hinge('nod',38,72)},
      {d:'M51 108Q53 118 63 121Q53 124 51 134Q49 124 39 121Q49 118 51 108Z',ink:'gold',fill:'gold',paint:.35,width:3.5,...hinge('spark',51,121,.2)},
    ],
  },
  ember:{
    mark:[
      {d:'M133 112L88 26L17 148Q72 156 124 151',fill:'gold'},
      {d:'M88 26Q113 32 128 23L127 47L93 38M88 26L95 14',ink:'rose',fill:'rose',paint:.5,width:4},
      {d:'M32 148Q47 121 52 101M65 66Q87 84 106 66',ink:'gold',width:4},
      {d:'M50 151Q47 128 56 116Q52 98 60 85L78 101Q88 98 97 101L109 88Q119 103 117 115Q126 130 121 151',fill:'rose',paint:.42},
      {d:'M69 122L69 124M103 122L103 124',width:7,...hinge('blink',85,123)},
      {d:'M82 130L86 134L90 130Z',fill:'milk',paint:.7,width:3},
      {...whiteTip,d:'M123 150C145 130 117 98 155 78Q172 69 178 54C192 111 176 147 123 150Z',fill:'rose',paint:.49},
      {...whiteTip,d:'M140 89L155 99L164 91L181 101Q185 85 178 54Q172 69 155 78Q146 82 140 89Z',fill:'milk',paint:.36,width:4},
    ],
    a:[
      {d:'M23 21Q52 15 90 22Q82 70 55 93Q57 126 78 151Q46 161 18 152Q26 121 28 94Q21 62 23 21Z',fill:'gold'},
      {d:'M42 36Q46 63 39 80M68 30Q65 58 51 78M40 110Q40 130 35 143M27 86L58 89L55 101L26 98Z',ink:'gold',width:4},
      {...curtainTail,d:'M62 125C118 122 72 62 139 52Q167 48 174 32C196 99 154 155 96 145Q67 140 62 125Z',fill:'rose',paint:.53},
      {...curtainTail,d:'M115 61Q138 61 139 84L151 73Q155 90 174 98Q190 70 174 32Q163 50 139 52Q123 54 115 61Z',fill:'milk',paint:.36,width:4},
      {...curtainTail,d:'M93 133Q124 134 145 110',ink:'rose',width:4},
      {d:'M118 22Q118 33 129 36Q118 37 115 49Q114 38 103 36Q116 34 118 22ZM143 23L145 22',ink:'gold',fill:'gold',paint:.65,width:3.5,...hinge('spark',117,36)},
      {d:'M166 132Q168 143 179 145Q168 147 166 160Q164 147 153 145Q164 143 166 132ZM144 157L145 158',ink:'gold',width:3.5,fill:'gold',paint:.42,...hinge('spark',166,145,.6)},
    ],
    b:[
      {...foxLeft,d:'M37 143L19 121L20 78L42 101L47 121Z',fill:'rose',paint:.45},
      {...foxRight,d:'M163 143L181 121L180 78L158 101L153 121Z',fill:'rose',paint:.45},
      {...foxLeft,d:'M37 143L59 99L68 111L80 106L86 144Z',fill:'dye',paint:.29},
      {...foxRight,d:'M163 143L141 99L132 111L120 106L114 144Z',fill:'dye',paint:.29},
      {...foxLeft,d:'M44 79L42 33L67 60L82 41L85 73L100 96L68 111Z',fill:'rose',paint:.46},
      {...foxRight,d:'M156 79L158 33L133 60L118 41L115 73L100 96L132 111Z',fill:'rose',paint:.46},
      {...foxLeft,d:'M44 79L68 91L100 96L68 111ZM44 79L67 60L84 68M19 103L34 94M68 111L60 142',width:3.5,fill:'milk',paint:.34},
      {...foxRight,d:'M156 79L132 91L100 96L132 111ZM156 79L133 60L116 68M181 103L166 94M132 111L140 142',width:3.5,fill:'milk',paint:.34},
      {...foxLeft,d:'M68 78Q70 84 78 82',width:4.5},
      {...foxRight,d:'M132 78Q130 84 122 82',width:4.5},
      {d:'M100 93V97',ink:'gold',width:7},
    ],
  },
} satisfies Record<'milu'|'serenna'|'frog'|'mouse'|'egg'|'aban'|'ember',Drawings>;
