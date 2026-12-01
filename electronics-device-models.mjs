const finite=(v,n)=>{if(typeof v!=="number"||!Number.isFinite(v))throw new TypeError(n+" must be finite");return v;};
export function nmosLevel1({vgs,vds,vth=1,beta=1e-3,lambda=0}={}){
 [vgs,vds,vth,beta,lambda].forEach((v,i)=>finite(v,["vgs","vds","vth","beta","lambda"][i]));
 if(vth<0||vth>10||beta<=0||beta>10||lambda<0||lambda>1||Math.abs(vgs)>50||Math.abs(vds)>50)throw new RangeError("MOSFET parameter outside bounded model range");
 if(vgs<=vth||vds<=0)return {region:vgs<=vth?"cutoff":"reverse-blocked",id:0,gm:0,gds:0};
 const overdrive=vgs-vth,triode=vds<overdrive;
 const id=triode?beta*(overdrive*vds-0.5*vds*vds)*(1+lambda*vds):0.5*beta*overdrive*overdrive*(1+lambda*vds);
 const gm=triode?beta*vds*(1+lambda*vds):beta*overdrive*(1+lambda*vds);
 const gds=triode?beta*(overdrive-vds)*(1+lambda*vds)+lambda*beta*(overdrive*vds-0.5*vds*vds):0.5*beta*overdrive*overdrive*lambda;
 if(![id,gm,gds].every(Number.isFinite)||id<0||gm<0||gds<0)throw new RangeError("MOSFET model produced invalid operating point");
 return {region:triode?"triode":"saturation",id,gm,gds,overdrive,model:"Shichman-Hodges Level-1 long-channel approximation"};
}
export function bjtForwardActive({vbe,vce=5,beta=100,is=1e-14,vt=0.02585}={}){
 [vbe,vce,beta,is,vt].forEach((v,i)=>finite(v,["vbe","vce","beta","is","vt"][i]));
 if(beta<=0||beta>1000||is<=0||is>1e-6||vt<0.01||vt>0.1||Math.abs(vbe)>1.5||Math.abs(vce)>100)throw new RangeError("BJT parameter outside bounded model range");
 if(vbe<=0||vce<=0)return {region:"cutoff-or-reverse",ic:0,ib:0,gm:0,rpi:Infinity};
 const exponent=Math.min(40,vbe/vt),ic=is*(Math.exp(exponent)-1),ib=ic/beta,gm=ic/vt,rpi=beta/gm;
 if(![ic,ib,gm,rpi].every(Number.isFinite)||ic<0)throw new RangeError("BJT model produced invalid operating point");
 return {region:vce<0.2?"saturation-unmodelled":"forward-active",ic,ib,gm,rpi,model:"Ideal forward-active Ebers-Moll exponential approximation"};
}
export function smallSignalVoltageDivider({r1,r2,load=Infinity,sourceResistance=0}={}){
 [r1,r2,sourceResistance].forEach((v,i)=>finite(v,["r1","r2","sourceResistance"][i]));
 if(r1<=0||r2<=0||sourceResistance<0||(!Number.isFinite(load)&&load!==Infinity)||load<=0)throw new RangeError("resistances must be positive and finite except optional infinite load");
 const parallel=1/(1/r2+(load===Infinity?0:1/load));
 const gain=parallel/(sourceResistance+r1+parallel),inputResistance=r1+parallel;
 return {gain,inputResistance,outputResistance:parallel,unit:"V/V"};
}
