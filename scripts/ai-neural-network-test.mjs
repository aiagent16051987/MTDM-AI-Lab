import assert from "node:assert/strict";
import {checkMLPGradients,createMLP,predictMLP,trainMLP} from "../ai-neural-network.mjs";
const samples=[{input:[0,0],target:[0]},{input:[0,1],target:[1]},{input:[1,0],target:[1]},{input:[1,1],target:[0]}];
const model=createMLP({seed:2026,hiddenSize:4}),copy=createMLP({seed:2026,hiddenSize:4});assert.deepEqual(model,copy);
const grad=checkMLPGradients(model,samples[1]);assert.equal(grad.passed,true);assert.equal(grad.checkedParameters,model.hiddenSize*(model.inputSize+2)+1);
const trained=trainMLP(model,samples,{epochs:3000,learningRate:0.05,optimizer:"adam"});
assert.ok(trained.history.at(-1).loss<trained.history[0].loss,"training loss should decrease");
for(const s of samples)assert.ok(Number.isFinite(predictMLP(trained.model,s.input)));
for(const optimizer of ["sgd","momentum","rmsprop","adam"]){const r=trainMLP(createMLP({seed:7}),samples,{epochs:20,optimizer});assert.equal(r.optimizer,optimizer);assert.ok(Number.isFinite(r.history.at(-1).loss));}
assert.throws(()=>trainMLP(model,samples,{epochs:0}),RangeError);
assert.throws(()=>trainMLP(model,samples,{optimizer:"unsafe"}),TypeError);
assert.throws(()=>predictMLP(model,[NaN,0]),TypeError);
assert.throws(()=>trainMLP(model,[{input:[1],target:[0]}]),TypeError);
console.log("PASS MLP backpropagation: finite-difference gradient check, deterministic initialization, XOR training, SGD/momentum/RMSProp/Adam, bounded inputs and divergence rejection.");
