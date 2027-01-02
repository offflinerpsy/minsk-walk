import catalog from '../../data/fronts12.json' with {type:'json'}

// Only explicit building types select the new families. Materials and entrances are illustrative.
export const seriesByUse={office:6,dormitory:7,hotel:8,education:9,retail:10}
export const frontByWay=new Map(Object.entries(catalog.classes).flatMap(([use,ids])=>ids.map(id=>[id,seriesByUse[use]])))
export const frontage=(id,kind,h)=>kind===2?0:
  (h>=3.1?frontByWay.get(id):undefined)??(kind===1&&h>=6?1+id%5:0)
export const baySize=[3.45,3.5,3.24,3.76,3.4,3.64,2.46,3.10,3.48,4.09,3.94]
export const cladding=[0x77959a,0xb67458,0x718397,0xbca483,0x8f9c83,0x526773,0xbb9878,0x88776a,0x748b7a,0x4d6766]
export const baseFinish=[0xb2bec5,0xd5b596,0xe5dfd2,0xd6c9a9,0xd6d3c7]
export const fenestration12=`
   if(series>5.5){
     float haze12=1.-smoothstep(.064,.27,max(fw.x,fw.y));
     float skyline12=smoothstep(-.20,.04,-slope.y+.035*sin(building.x*.7+building.y*.53));
     vec3 tint12=mix(vec3(.055,.095,.109),vec3(.27,.42,.55),skyline12);
     tint12+=.036*sin(5.*slope.x+building.y*.16+building.x*.24);
     vec3 stone12=diffuseColor.rgb;
     float window12=pane*glassArea;
     bool curtainWall14=series==6. || series==10.;
     float glass12=window12*frame;
     if(curtainWall14){
       float transom12=smoothstep(.005,.014+fw.y,abs(rear.y+.21));
       float post12=smoothstep(.006,.013+fw.x,abs(rear.x));
       float edge12=frameEdge.x*frameEdge.y*transom12*post12;
       glass12=window12*edge12;
       vec3 metal12=vec3(.054,.071,.076);
       vec3 panel12=mix(metal12,vec3(.24,.29,.31),.5+.42*step(.33,p.y));
       if(series==10.)panel12=mix(vec3(.62,.56,.49),metal12,step(.25,p.y));
       diffuseColor.rgb=mix(panel12,mix(metal12,tint12,edge12),window12);
       if(floorHeight<.26)diffuseColor.rgb=vec3(.075,.078,.08);
     }else{
       // Half-bond masonry. Use distance along each bay so that the brick size
       // is independent of the wall's orientation.
       vec2 brick12=vec2(facade.x*(series==9.?15.:12.),floorHeight*12.8);
       brick12.x+=.5*mod(floor(brick12.y),2.);
       vec2 brickEdge=abs(fract(brick12)-.5);
       float mortar12=max(smoothstep(.448,.49,brickEdge.x),smoothstep(.412,.49,brickEdge.y));
       float brickTint=fract(sin(dot(floor(brick12),vec2(13.31,15.134)))*273.7);
       float brickAA=1.-smoothstep(.12,.62,max(fw.x*14.,fw.y*41.));
       vec3 pattern12=stone12*(.87+.28*brickTint);
       if(series==7. || series==9.)diffuseColor.rgb=mix(stone12,mix(pattern12,vec3(.48,.427,.36),.53*mortar12),brickAA*(1.-pane));
       float sill12=1.-smoothstep(.016,.022+fw.y,abs(p.y-.315));
       if(series==9.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.34,.31),.68*step(.324,q.y)*(1.-pane));
       if(series==8.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.216,.18,.151),.82*smoothstep(.435,.45,q.x)*(1.-pane));
       diffuseColor.rgb*=1.-.34*sill12*(1.-pane)*haze12;
     }
     if(glass12>.001){
       // Rays start at the sash. Interior X/Y are fractions of a bay, Z is
       // in metres. The first boundary reached is a side, the ceiling, floor
       // or back wall. Clipping to the box avoids repeating shelves through a jamb.
       bool shop14=series==10. && floorHeight<2.95;
       bool quiet14=series==7. || series==8.;
       vec2 cell14=floor(facade)+vec2(2.3*series,series);
       vec3 hash14=fract(cell14.xyx*vec3(.1031,.1030,.0973));
       hash14+=dot(hash14,hash14.yzx+33.33);
       vec3 rng14=fract((hash14.xxy+hash14.yzz)*hash14.zyx);
       float light14=smoothstep(.53,.61,rng14.x);
       if(shop14)light14=.84+.16*rng14.x;
       vec3 tintRoom14=mix(vec3(.50,.56,.53),vec3(.74,.51,.31),rng14.z);
       vec3 warm14=quiet14?vec3(1.,.57,.235):vec3(1.,.80,.56);
       float glow14=light14*(.16+dusk*.84);
       vec3 view14=tint12*(.77+.38*rng14.y);
       if(haze12>.001){
         float back14=2.18+.93*rng14.z;
         vec2 far14=(vec2(.50,.47)-sign(slope)*rear)/max(vec2(.00001),abs(slope));
         float dist14=min(back14,min(far14.x,far14.y));
         vec2 hit14=rear+dist14*slope;
         float z14=dist14/back14;
         vec2 tex14=vec2(hit14.x,hit14.y);
         float roomAA14=.003+max(fw.x,fw.y)*1.45;
         vec3 room14=tintRoom14*.34;
         float line14=0.;
         if(dist14>=back14){
           // Rear wall with a framed panel and a contrasting lower strip.
           vec2 art14=abs(tex14-vec2(.35*(rng14.z-.5),-.067));
           float rim14=1.-smoothstep(.0,roomAA14,max(art14.x-.177,art14.y-.146));
           float card14=1.-smoothstep(.0,roomAA14,max(art14.x-.157,art14.y-.126));
           room14=mix(room14,vec3(.032,.026,.022),rim14);
           room14=mix(room14,mix(vec3(.059,.112,.131),vec3(.33,.174,.093),rng14.x),card14);
           room14*=1.-.48*smoothstep(.21,.225,hit14.y);
         }else if(far14.x<far14.y){
           room14*=.49+.43*z14;
           room14*=1.-.43*(1.-smoothstep(.021,.025+roomAA14,abs(z14-.6)));
         }else if(slope.y<0.){
           room14=tintRoom14*(.53-.23*z14);
           float strip14=abs(abs(hit14.x)-(.131+.052*rng14.y));
           line14=(1.-smoothstep(.013,.021+roomAA14,strip14))*
             smoothstep(.14,.19,z14)*(1.-smoothstep(.84,.88,z14));
         }else room14=vec3(.095,.073,.058)*(.6+.35*z14);
         room14*=.62+.38*smoothstep(.0,.081,.5-abs(hit14.x));
         room14+=line14*(.24+.69*light14)*warm14;
         if(shop14){
           // Offset bays of shelves and plain packages inside the window.
           // Profiles move at two different depths and stop at the side walls.
           vec2 rack14=rear+.98*slope;
           if(dist14>.98 && abs(rack14.x)<.448){
             float column14=floor((rack14.x+.5)*4.);
             float row14=floor((rack14.y+.5)*5.);
             float shelf14=fract((rack14.y+.5)*5.);
             float pack14=(rack14.x+.5)*13.;
             float lot14=fract(17.81*rng14.y+floor(pack14)*.613+row14*.419);
             vec3 tone14=mix(vec3(.62,.247,.098),vec3(.136,.302,.269),step(.46,lot14));
             tone14=mix(tone14,vec3(.76,.603,.339),step(.80,lot14));
             float mask14=smoothstep(.21+.45*lot14,.28+.45*lot14,shelf14)*
               (1.-smoothstep(.37,.475,abs(fract(pack14)-.5)));
             float rail14=smoothstep(.907,.983,shelf14);
             float post14=smoothstep(.445,.49,abs(fract((rack14.x+.5)*4.)-.5));
             float strength14=1.-smoothstep(.013,.043,roomAA14);
             vec3 display14=mix(room14*.58,tone14,mask14);
             display14=mix(display14,vec3(.82,.55,.31),rail14);
             display14=mix(display14,vec3(.076,.052,.037),post14);
             if(row14>0. && mod(column14+floor(5.*rng14.y),4.)!=0.)
               room14=mix(room14,display14,strength14);
           }
           vec2 plinth14=rear+.46*slope;
           if(dist14>.46 && plinth14.y>.235){
             room14=mix(vec3(.14,.094,.058),vec3(.73,.54,.32),
               1.-smoothstep(.002,.018+roomAA14,abs(plinth14.y-.25)));
           }
         }else{
           vec2 desk14=rear+.92*slope;
           if(dist14>.92 && abs(desk14.x)<.401){
             float book14=fract((desk14.x+.51)*21.);
             float screen14=abs(desk14.x+.164-.32*rng14.z);
             if(desk14.y>.205)room14=vec3(.094,.054,.034);
             else if(desk14.y>.19)room14=vec3(.33,.194,.091);
             else if(!quiet14&&rng14.y<.69&&desk14.y>.006&&screen14<.121)
               room14=vec3(.022,.036,.047)*(.42+.75*step(.109,screen14));
             else if(desk14.x>.215 && desk14.y>.056+.06*fract(floor((desk14.x+.51)*21.)*.37))
               room14=mix(vec3(.169,.216,.115),vec3(.41,.183,.108),book14);
           }
           vec2 cloth14=rear+.354*slope;
           if(quiet14){
             float fabric14=smoothstep(.102,.119+roomAA14,
               abs(cloth14.x+.053*(rng14.x-.5))+.248*(rng14.y-.5));
             vec3 weave14=mix(vec3(.45,.32,.25),vec3(.283,.295,.31),rng14.z);
             room14=mix(room14,weave14*(.83+.14*cos(104.*cloth14.x)),fabric14*.87);
           }else{
             float blind14=1.-smoothstep(.0,.015+roomAA14,cloth14.y+.39-.576*rng14.y*rng14.y);
             float rib14=.87+.13*cos(126.*cloth14.y)*(1.-smoothstep(.009,.03,roomAA14));
             room14=mix(room14,vec3(.29,.313,.298)*rib14,blind14*.91);
           }
         }
         float reflect14=(shop14?.17:.245)+.132*rng14.y+.13*smoothstep(.08,.39,abs(slope.x));
         view14=mix(view14,mix(room14,tint12,reflect14),haze12);
         view14*=.58+.42*smoothstep(.0,.061,min(halfSize.x-abs(rear.x),halfSize.y-abs(rear.y)));
         totalEmissiveRadiance+=glass12*haze12*warm14*glow14*(.62*room14+.18*line14);
       }
       diffuseColor.rgb=mix(diffuseColor.rgb,view14,glass12);
       totalEmissiveRadiance+=glass12*dusk*light14*warm14*mix(.182,shop14?.097:.026,haze12);
     }
   }
   if(series== -4.){
     // Vestibule glass uses local metres. A second door and ceiling lights
     // appear behind the real frame and handles, with their own parallax.
     vec2 ray14=eyeInBay.xy/max(.1,abs(eyeInBay.z));
     vec2 foyer14=facade+vec2(ray14.x,-ray14.y)*1.14;
     vec2 portal14=abs(foyer14-vec2(0.,1.16));
     float passage14=1.-smoothstep(.00,.043,max(portal14.x-.847,portal14.y-1.079));
     float inner14=smoothstep(.017,.056,portal14.x)*passage14;
     vec3 glowDoor14=mix(vec3(1.,.667,.322),vec3(.92,.837,.672),step(8.5,housing.z));
     vec3 lobby14=mix(vec3(.275,.23,.175),vec3(.043,.067,.072),inner14);
     lobby14*=.74+.26*step(.25,foyer14.y);
     float rail14=1.-smoothstep(.024,.047,abs(foyer14.y-1.144));
     float lamps14=1.-smoothstep(.013,.065,abs(foyer14.y-2.38));
     lobby14=mix(lobby14,vec3(.47,.42,.336),rail14*inner14);
     diffuseColor.rgb=mix(lobby14,vec3(.15,.283,.345),.17+.24*smoothstep(1.,2.6,facade.y));
     totalEmissiveRadiance+=glowDoor14*(.64*lamps14+dusk*(lobby14+.063));
   }
   if(series== -5.)totalEmissiveRadiance+=vec3(1.,.773,.452)*(.37+1.64*dusk);
   if(series== -6.){
     vec2 block14=facade/vec2(.51,.309);
     block14.x+=.5*mod(floor(block14.y),2.);
     vec2 joint14=abs(fract(block14)-.5);
     float wear14=fract(sin(dot(floor(block14),vec2(37.17,54.82)))*512.12);
     float fade14=1.-smoothstep(.015,.081,max(fw.x,fw.y));
     float seam14=max(smoothstep(.479,.498,joint14.x),smoothstep(.459,.498,joint14.y));
     diffuseColor.rgb*=1.+fade14*(.19*(wear14-.5)-.39*seam14+.09*(grit-.5));
   }
`
