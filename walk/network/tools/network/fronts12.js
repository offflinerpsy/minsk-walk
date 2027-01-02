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
     float slats12=.5+.5*cos(128.*curtain.y);
     float perRoom=fract(sin(dot(floor(facade),vec2(31.3,19.18)))*216.12);
     float blind12=(1.-smoothstep(.0,.022,curtain.y+.28-.48*perRoom))*haze12;
     if(series==6. || series==10.){
       float transom12=smoothstep(.005,.014+fw.y,abs(rear.y+.21));
       float post12=smoothstep(.006,.013+fw.x,abs(rear.x));
       float edge12=frameEdge.x*frameEdge.y*transom12*post12;
       vec3 metal12=vec3(.054,.071,.076);
       float lamp12=1.-smoothstep(.002,.011+fw.y,abs(curtain.y+.184));
       float bay12=smoothstep(.0,.026,abs(curtain.x)-.031);
       vec3 interior12=mix(vec3(.12,.106,.085),vec3(.024,.042,.039),bay12);
       vec3 coating12=mix(interior12,tint12,.38+.3*perRoom);
       coating12=mix(coating12,vec3(.22,.24,.23)*(.92+.08*slats12),blind12*.65);
       coating12+=lamp12*bay12*vec3(.47,.38,.23)*haze12;
       if(series==10. && floorHeight<2.95){
         float shelf12=1.-smoothstep(.01,.04+fw.y*5.,abs(fract(curtain.y*5.+.23)-.5));
         float glow12=smoothstep(.26,.38,perRoom)*.8;
         coating12=mix(coating12,vec3(.49,.256,.119)*(.41+.7*glow12),(.11+.46*shelf12)*haze12);
         totalEmissiveRadiance+=dusk*window12*edge12*vec3(.35,.195,.094)*(.33+.61*glow12);
       }
       vec3 panel12=mix(metal12,vec3(.24,.29,.31),.5+.42*step(.33,p.y));
       if(series==10.)panel12=mix(vec3(.62,.56,.49),metal12,step(.25,p.y));
       diffuseColor.rgb=mix(panel12,mix(metal12,coating12,edge12),window12);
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
       float glass12=window12*frame;
       diffuseColor.rgb=mix(diffuseColor.rgb,tint12,glass12*(.16+.24*perRoom));
     }
   }
`
