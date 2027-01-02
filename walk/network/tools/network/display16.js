// Fragment inside the retail ground-floor glass branch of fenestration12.
// The rack, goods and fascia intersect the viewing ray at separate depths.
// Local product coordinates are nominal metres, height measured from the shelf.
export const display16=`
           vec2 rack14=rear+.98*slope;
           float section16=mod(bayNumber,3.);
           bool pots16=section16<.5;
           bool books16=section16>.5 && section16<1.5;
           float pitch16=pots16?.67:books16?.435:.86;
           float rows16=pots16?3.:books16?4.:2.;
           float origin16=books16?.718:.786;
           float depth16=(pots16?.93:books16?1.21:.80)+.14*rng14.y;
           float spread16=.375+.055*rng14.z;
           vec2 span16=vec2(3.94,3.);
           vec2 goods16=(rack14+(depth16-.98)*slope)*span16;
           float gap16=max(.004,2.1*max(fw.x,fw.y));
           float fade16=1.-smoothstep(.009,.039,max(fw.x,fw.y));
           vec3 wood16=mix(vec3(.155,.067,.03),vec3(.38,.209,.092),rng14.x);
           if(books16)wood16=vec3(.136,.074,.043);
           if(!pots16&&!books16)wood16=vec3(.066,.059,.048);
           // Recessed wood back and soft shadows under each board.
           vec2 back16=goods16+.264*slope*span16;
           float fall16=origin16-back16.y;
           if(dist14>depth16+.264&&abs(back16.x)<spread16*3.94&&fall16>0.&&fall16<rows16*pitch16){
             float wash16=.28+.52*smoothstep(.0,.25,fract(fall16/pitch16));
             vec3 lining16=books16?wood16:mix(wood16,tintRoom14,.47);
             room14=mix(room14,lining16*wash16,fade16);
           }
           float lift16=origin16-goods16.y;
           float tier16=floor(lift16/pitch16);
           float h16=lift16-tier16*pitch16;
           float skip16=fract((tier16+1.)*.381+rng14.z*4.19);
           float count16=pots16?5.+floor(2.*skip16):books16?23.+floor(5.*skip16):3.;
           float unit16=7.88*spread16/count16;
           float coord16=goods16.x/unit16+count16*.5;
           float cell16=floor(coord16);
           float local16=(fract(coord16)-.5)*unit16;
           float seed16=fract((cell16+1.)*.317+skip16*.893+rng14.x*2.17);
           float style16=fract((cell16+2.)*.712+skip16*2.161);
           if(dist14>depth16-.18 && abs(goods16.x)<spread16*3.94 && tier16>=0. && tier16<rows16 && fade16>.0){
             vec3 item16=vec3(.0);
             float mask16=0.;
             // A partly empty shelf lets the rear board remain visible.
             if(pots16 && (seed16>.12||tier16<.5)){
               float tall16=.32+.245*style16;
               float f16=clamp(h16/tall16,0.,1.);
               float belly16=.129+.055*seed16;
               float neck16=.24+.36*style16;
               float shape16=mix(.62,1.,smoothstep(0.,.33,f16))*
                 mix(1.,neck16,smoothstep(.41,.82,f16))+.085*smoothstep(.87,.95,f16);
               float radius16=belly16*shape16;
               // Closest approach of the ray to a vertical round body.
               float tangent16=3.94*slope.x;
               float curve16=1.+tangent16*tangent16;
               float edge16=radius16*sqrt(curve16);
               float front16=(local16*tangent16+sqrt(max(0.,edge16*edge16-local16*local16)))/curve16;
               float normal16=clamp((local16-front16*tangent16)/radius16,-1.,1.);
               vec3 clay16=mix(vec3(.62,.175,.074),vec3(.035,.311,.287),step(.37,seed16));
               clay16=mix(clay16,vec3(.83,.734,.537),step(.72,seed16));
               float gloss16=pow(max(0.,1.-abs(normal16+.38)*2.7),4.);
               item16=clay16*(.43+.56*sqrt(max(0.,1.-normal16*normal16))-.19*normal16);
               item16+=vec3(.72,.75,.67)*gloss16*(.19+.62*step(.37,seed16));
               item16*=.58+.42*smoothstep(.0,.06,h16);
               item16=mix(item16,vec3(.755,.534,.23),.78*smoothstep(.93,.98,f16));
               mask16=(1.-smoothstep(edge16-gap16,edge16+gap16,abs(local16)))*
                 (1.-smoothstep(tall16-gap16,tall16+gap16,h16));
             }else if(books16 && seed16>.135){
               // Thick bindings, foil bands and a low horizontal stack at one end.
               float tall16=.245+.124*style16;
               float x16=local16+.009*style16;
               vec3 dye16=mix(vec3(.32,.056,.036),vec3(.035,.126,.211),step(.28,seed16));
               dye16=mix(dye16,vec3(.57,.356,.099),step(.58,seed16));
               dye16=mix(dye16,vec3(.164,.254,.119),step(.79,seed16));
               float gapBook16=min(abs(h16-.047),abs(h16-tall16+.046));
               float foil16=1.-smoothstep(.004,.009+gap16,gapBook16);
               item16=mix(dye16*(1.-.42*pow(abs(x16/unit16)*1.84,2.)),vec3(.84,.68,.365),foil16*.78);
               mask16=(1.-smoothstep(.43*unit16-gap16,.45*unit16+gap16,abs(x16)))*
                 (1.-smoothstep(tall16-gap16,tall16+gap16,h16));
             }else if(!pots16&&!books16){
               // Brass standard and base, tapered linen shade with a lit lower hem.
               float reach16=.47+.167*seed16;
               float cone16=clamp((h16-reach16+.228)/.228,0.,1.);
               float rim16=.234-.087*cone16;
               float x16=abs(local16);
               float bulb16=.58+.4*style16;
               float halo16=max(.0,1.-x16/(.34+.11*cone16));
               room14+=fade16*bulb16*vec3(.39,.181,.053)*halo16*halo16*
                 (1.-smoothstep(.09,.37,abs(h16-reach16+.136)));
               float foot16=mix(.159,.018,smoothstep(.019,.056,h16));
               float fabric16=smoothstep(reach16-.228-gap16,reach16-.228+gap16,h16);
               vec3 brass16=vec3(.58,.341,.117)*(.61+.67*step(local16,.0));
               vec3 linen16=mix(vec3(.91,.529,.205),vec3(.792,.746,.607),step(.47,style16));
               linen16*=bulb16*(1.62-.62*x16/rim16+.056*cos(117.*local16));
               linen16*=.68+.32*smoothstep(.0,.056,min(cone16,1.-cone16));
               item16=mix(brass16,linen16,fabric16);
               float profile16=mix(foot16,rim16,fabric16);
               mask16=(1.-smoothstep(profile16-gap16,profile16+gap16,x16))*
                 (1.-smoothstep(reach16-gap16,reach16+gap16,h16));
             }
             if(books16 && abs(goods16.x-.85*sign(skip16-.5))<.28){
               float stack16=fract(h16/.066);
               item16=mix(vec3(.093,.131,.129),vec3(.78,.653,.448),smoothstep(.13,.22,stack16));
               mask16=1.-smoothstep(.244,.263+gap16,h16);
             }
             room14=mix(room14,item16,mask16*fade16);
           }
           // A shelf is a horizontal board, not a line on the product plane.
           vec2 lip16=goods16-.245*slope*span16;
           float board16=origin16-lip16.y;
           float level16=clamp(floor(board16/pitch16+.5),0.,rows16-1.);
           float offset16=board16-level16*pitch16;
           if(dist14>depth16-.245&&abs(lip16.x)<spread16*3.94+.035){
             float reach16=.245*3.*slope.y;
             float bevel16=1.-smoothstep(.022,.027+gap16,abs(offset16+.022));
             float boardFace16=smoothstep(min(0.,reach16)-gap16,min(0.,reach16)+gap16,offset16)*
               (1.-smoothstep(max(0.,reach16)-gap16,max(0.,reach16)+gap16,offset16));
             vec3 top16=wood16*(reach16<0.?.48:1.47);
             room14=mix(room14,top16,boardFace16*fade16);
             room14=mix(room14,wood16+vec3(.285,.191,.104)*smoothstep(-.016,.0,offset16),bevel16*fade16);
             if(board16<rows16*pitch16&&abs(lip16.x)>spread16*3.94-.022)
               room14=mix(room14,wood16*.52,fade16);
           }
           vec2 plinth16=rear+.414*slope;
           if(dist14>.414 && plinth16.y>.251){
             float seam16=abs(fract(plinth16.x*5.+.5)-.5);
             room14=wood16*(.53+.36*smoothstep(.0,.039,seam16));
             room14+=vec3(.48,.304,.151)*(1.-smoothstep(.003,.014+fw.y,abs(plinth16.y-.259)));
           }
`
