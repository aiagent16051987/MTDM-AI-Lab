const finite=(v,n)=>{if(typeof v!=="number"||!Number.isFinite(v))throw new TypeError(n+" must be finite");return v;};
export function forwardPlanar2R({link1,link2,theta1,theta2}={}){
 [link1,link2,theta1,theta2].forEach((v,i)=>finite(v,["link1","link2","theta1","theta2"][i]));
 if(link1<=0||link2<=0||link1>100||link2>100)throw new RangeError("link lengths must be in (0,100]");
 return {x:link1*Math.cos(theta1)+link2*Math.cos(theta1+theta2),y:link1*Math.sin(theta1)+link2*Math.sin(theta1+theta2)};
}
export function inversePlanar2R({x,y,link1,link2,elbow="down",jointLimits=[[-Math.PI,Math.PI],[-Math.PI,Math.PI]],tolerance=1e-9}={}){
 [x,y,link1,link2,tolerance].forEach((v,i)=>finite(v,["x","y","link1","link2","tolerance"][i]));
 if(link1<=0||link2<=0||link1>100||link2>100||tolerance<=0||tolerance>1e-3)throw new RangeError("invalid IK dimensions or tolerance");
 if(!["up","down"].includes(elbow))throw new TypeError("elbow must be up or down");
 if(!Array.isArray(jointLimits)||jointLimits.length!==2||jointLimits.some(l=>!Array.isArray(l)||l.length!==2||!l.every(Number.isFinite)||l[0]>l[1]))throw new TypeError("jointLimits must contain two finite [min,max] pairs");
 const r2=x*x+y*y,c2=(r2-link1*link1-link2*link2)/(2*link1*link2);
 if(c2 < -1-tolerance||c2>1+tolerance)throw new RangeError("target is unreachable");
 const bounded=Math.max(-1,Math.min(1,c2)),s2=(elbow==="down"?-1:1)*Math.sqrt(Math.max(0,1-bounded*bounded));
 const theta2=Math.atan2(s2,bounded),theta1=Math.atan2(y,x)-Math.atan2(link2*s2,link1+link2*bounded);
 const angles=[theta1,theta2];
 for(let i=0;i<2;i++)if(angles[i]<jointLimits[i][0]-tolerance||angles[i]>jointLimits[i][1]+tolerance)throw new RangeError("IK solution violates joint "+i+" limits");
 const actual=forwardPlanar2R({link1,link2,theta1,theta2}),residual=Math.hypot(actual.x-x,actual.y-y);
 if(residual>tolerance*10)throw new RangeError("IK forward-kinematics residual exceeds tolerance");
 return {theta1,theta2,elbow,position:actual,residual,converged:true,iterations:0,method:"closed-form planar 2R inverse kinematics"};
}
