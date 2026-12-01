const finite=(value,name,min,max)=>{
  if(typeof value!=="number"||!Number.isFinite(value)||value<min||value>max)
    throw new RangeError(name+" must be finite and between "+min+" and "+max);
  return value;
};
function validateModel({epsilon=1,sigma=1,cutoff=2.5,minDistance=0.2,boxLength=12}={}){
  const model={epsilon:finite(epsilon,"epsilon",1e-8,1e4),sigma:finite(sigma,"sigma",1e-4,1e3),
    cutoff:finite(cutoff,"cutoff",0.5,20),minDistance:finite(minDistance,"minimum pair distance",1e-4,1e3),
    boxLength:finite(boxLength,"box length",1,1e4)};
  if(model.cutoff>=model.boxLength/2)throw new RangeError("periodic cutoff must be smaller than half the cubic box length");
  return model;
}
function validateParticles(particles){
  if(!Array.isArray(particles)||particles.length<1||particles.length>128)
    throw new RangeError("3D particle count must be between 1 and 128");
  for(const [i,p] of particles.entries()){
    if(!p||![p.x,p.y,p.z,p.vx,p.vy,p.vz].every(Number.isFinite))
      throw new TypeError("3D particle "+i+" must have finite position and velocity");
    if(p.mass!==undefined)finite(p.mass,"particle mass",1e-8,1e8);
  }
}
const wrap=(x,L)=>((x%L)+L)%L;
const image=(x,L)=>x-L*Math.round(x/L);
function pairTerms(r,m){
  const sr2=(m.sigma/r)**2,sr6=sr2**3,sr12=sr6*sr6;
  const rc=m.cutoff,cr2=(m.sigma/rc)**2,cr6=cr2**3,cr12=cr6*cr6;
  const u=4*m.epsilon*(sr12-sr6),uc=4*m.epsilon*(cr12-cr6);
  const f=24*m.epsilon/r*(2*sr12-sr6),fc=24*m.epsilon/rc*(2*cr12-cr6);
  // Shift both potential and radial force to zero at the cutoff.
  return {potential:u-uc+(r-rc)*fc,forceMagnitude:f-fc};
}
export function lennardJonesPair3D(distance,model={}){
  const m=validateModel(model);finite(distance,"distance",m.minDistance,1e6);
  if(distance>=m.cutoff)return {potential:0,forceMagnitude:0};
  return pairTerms(distance,m);
}
export function calculateLennardJonesForces3D(particles,model={}){
  validateParticles(particles);const m=validateModel(model),forces=particles.map(()=>({fx:0,fy:0,fz:0}));
  for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++){
    const a=particles[i],b=particles[j],dx=image(b.x-a.x,m.boxLength),dy=image(b.y-a.y,m.boxLength),dz=image(b.z-a.z,m.boxLength);
    const r2=dx*dx+dy*dy+dz*dz;
    if(r2<m.minDistance*m.minDistance)throw new RangeError("3D particle separation is below the collision guard");
    if(r2>=m.cutoff*m.cutoff)continue;
    const r=Math.sqrt(r2),f=pairTerms(r,m).forceMagnitude,fx=f*dx/r,fy=f*dy/r,fz=f*dz/r;
    forces[i].fx-=fx;forces[i].fy-=fy;forces[i].fz-=fz;
    forces[j].fx+=fx;forces[j].fy+=fy;forces[j].fz+=fz;
  }
  return forces;
}
export function calculateNanoObservables3D(particles,model={}){
  validateParticles(particles);const m=validateModel(model);
  let kineticEnergy=0,potentialEnergy=0,momentumX=0,momentumY=0,momentumZ=0,virial=0;
  for(const p of particles){const mass=p.mass??1;kineticEnergy+=0.5*mass*(p.vx*p.vx+p.vy*p.vy+p.vz*p.vz);
    momentumX+=mass*p.vx;momentumY+=mass*p.vy;momentumZ+=mass*p.vz;}
  for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++){
    const a=particles[i],b=particles[j],dx=image(b.x-a.x,m.boxLength),dy=image(b.y-a.y,m.boxLength),dz=image(b.z-a.z,m.boxLength);
    const r2=dx*dx+dy*dy+dz*dz;if(r2<m.minDistance*m.minDistance)throw new RangeError("3D particle separation is below the collision guard");
    if(r2>=m.cutoff*m.cutoff)continue;
    const r=Math.sqrt(r2),terms=pairTerms(r,m);potentialEnergy+=terms.potential;virial+=r*terms.forceMagnitude;
  }
  const volume=m.boxLength**3;
  return {kineticEnergy,potentialEnergy,totalEnergy:kineticEnergy+potentialEnergy,momentumX,momentumY,momentumZ,
    temperature3D:2*kineticEnergy/(3*particles.length),virial,volume,numberDensity:particles.length/volume,
    particleCount:particles.length,units:"reduced Lennard-Jones units"};
}
export function createNanoLattice3D({count=64,columns=4,rows=4,spacing=1.35,seed=20261201,velocityScale=0.15,boxLength=12}={}){
  if(!Number.isInteger(count)||count<1||count>128)throw new RangeError("count must be an integer from 1 to 128");
  if(!Number.isInteger(columns)||columns<1||columns>8||!Number.isInteger(rows)||rows<1||rows>8)
    throw new RangeError("lattice rows and columns must be integers from 1 to 8");
  finite(spacing,"spacing",0.5,3);finite(velocityScale,"velocityScale",0,1);
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError("seed must be an unsigned 32-bit integer");
  const m=validateModel({boxLength});const depth=Math.ceil(count/(columns*rows));
  if(columns*spacing>=boxLength||rows*spacing>=boxLength||depth*spacing>=boxLength)
    throw new RangeError("3D lattice does not fit inside the periodic box");
  let state=seed>>>0;const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
  const particles=[];
  for(let i=0;i<count;i++)particles.push({x:wrap((i%columns+0.5)*spacing,boxLength),
    y:wrap((Math.floor(i/columns)%rows+0.5)*spacing,boxLength),
    z:wrap((Math.floor(i/(columns*rows))+0.5)*spacing,boxLength),
    vx:(random()-0.5)*velocityScale,vy:(random()-0.5)*velocityScale,vz:(random()-0.5)*velocityScale,mass:1});
  const means=["vx","vy","vz"].map(k=>particles.reduce((s,p)=>s+p[k],0)/count);
  particles.forEach(p=>{p.vx-=means[0];p.vy-=means[1];p.vz-=means[2];});
  const forces=calculateLennardJonesForces3D(particles,m);
  return particles.map((p,i)=>({...p,...forces[i]}));
}
export function integrateNanoStep3D(particles,dt=0.0005,model={}){
  validateParticles(particles);const m=validateModel(model);finite(dt,"dt",1e-7,0.002);
  const old=calculateLennardJonesForces3D(particles,m);
  const half=particles.map((p,i)=>{const mass=p.mass??1;
    return {...p,x:wrap(p.x+(p.vx+0.5*old[i].fx/mass*dt)*dt,m.boxLength),
      y:wrap(p.y+(p.vy+0.5*old[i].fy/mass*dt)*dt,m.boxLength),
      z:wrap(p.z+(p.vz+0.5*old[i].fz/mass*dt)*dt,m.boxLength),
      vx:p.vx+0.5*old[i].fx/mass*dt,vy:p.vy+0.5*old[i].fy/mass*dt,vz:p.vz+0.5*old[i].fz/mass*dt};});
  const nextForces=calculateLennardJonesForces3D(half,m);
  return half.map((p,i)=>{const mass=p.mass??1,next={...p,
    vx:p.vx+0.5*nextForces[i].fx/mass*dt,vy:p.vy+0.5*nextForces[i].fy/mass*dt,
    vz:p.vz+0.5*nextForces[i].fz/mass*dt,...nextForces[i]};
    if(![next.x,next.y,next.z,next.vx,next.vy,next.vz,next.fx,next.fy,next.fz].every(Number.isFinite))
      throw new RangeError("3D molecular dynamics state became non-finite");
    return next;});
}
