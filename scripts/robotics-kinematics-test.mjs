import assert from "node:assert/strict";
import {forwardPlanar2R,inversePlanar2R} from "../robotics-kinematics.mjs";
for(const elbow of ["up","down"]){const target={x:1.2,y:0.8,link1:1,link2:1};
 const result=inversePlanar2R({...target,elbow});assert.equal(result.converged,true);assert.ok(result.residual<1e-8);
 const check=forwardPlanar2R({...target,theta1:result.theta1,theta2:result.theta2});assert.ok(Math.hypot(check.x-target.x,check.y-target.y)<1e-8);
}
const a=inversePlanar2R({x:2,y:0,link1:1,link2:1});assert.ok(Math.abs(a.theta1)<1e-8);assert.ok(Math.abs(a.theta2)<1e-8);
assert.throws(()=>inversePlanar2R({x:3,y:0,link1:1,link2:1}),/unreachable/);
assert.throws(()=>inversePlanar2R({x:1,y:1,link1:1,link2:1,jointLimits:[[0,0],[0,0]]}),/joint/);
assert.throws(()=>inversePlanar2R({x:NaN,y:0,link1:1,link2:1}),TypeError);
assert.throws(()=>inversePlanar2R({x:1,y:0,link1:-1,link2:1}),RangeError);
console.log("PASS planar 2R IK: both elbow branches, forward-kinematics residual, singular full extension, unreachable target and joint-limit rejection.");
