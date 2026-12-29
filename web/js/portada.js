import{$ as Xo,A as ko,C as Ot,E as be,F as lt,G as Ne,H as ke,I as k,J as Vt,M as Wo,N as Ho,O as b,P as We,Q as jt,R as ct,T as Pe,U as Lt,V as xe,W as K,X as qo,Y as He,Z as Qo,_ as $o,a as Ao,aa as Ko,b as Ro,ba as Gt,c as st,ca as Yo,d as zo,da as Zo,e as Eo,ea as Jo,f as Fo,fa as ea,g as Bo,ga as qe,h as Do,i as Uo,j as it,ja as ta,k as No,l as Io,la as oa,m as Oo,ma as aa,n as Vo,o as ce,oa as ra,p as jo,pa as sa,q as Lo,qa as ia,r as q,ra as na,s as Nt,sa as kt,t as X,ta as Wt,u as Go,v as It,w as fe,x as Ue,y as nt,z as O}from"./tres-LTC6K7YC.js";var Qe=class g extends k{constructor(t,s={}){super(t),this.isReflector=!0,this.type="Reflector",this.forceUpdate=!1,this._reflectionCameras=new WeakMap;let i=this,l=s.color!==void 0?new O(s.color):new O(8355711),c=s.textureWidth||512,f=s.textureHeight||512,w=s.clipBias||0,v=s.shader||g.ReflectorShader,re=s.multisample!==void 0?s.multisample:4,A=new Ne,N=new X,J=new X,Ve=new X,ue=new Ue,Re=new X(0,0,-1),$=new It,_e=new X,ze=new X,R=new It,he=new Ue,Ee=new fe(c,f,{samples:re,type:ce}),me=new K({name:v.name!==void 0?v.name:"unspecified",uniforms:xe.clone(v.uniforms),fragmentShader:v.fragmentShader,vertexShader:v.vertexShader});me.uniforms.tDiffuse.value=Ee.texture,me.uniforms.color.value=l,me.uniforms.textureMatrix.value=he,this.material=me,this.onBeforeRender=function(F,pe,de){let B=this.getReflectionCamera(de);if(J.setFromMatrixPosition(i.matrixWorld),Ve.setFromMatrixPosition(de.matrixWorld),ue.extractRotation(i.matrixWorld),N.set(0,0,1),N.applyMatrix4(ue),_e.subVectors(J,Ve),_e.dot(N)>0===!0&&this.forceUpdate===!1)return;_e.reflect(N).negate(),_e.add(J),ue.extractRotation(de.matrixWorld),Re.set(0,0,-1),Re.applyMatrix4(ue),Re.add(Ve),ze.subVectors(J,Re),ze.reflect(N).negate(),ze.add(J),B.position.copy(_e),B.up.set(0,1,0),B.up.applyMatrix4(ue),B.up.reflect(N),B.lookAt(ze),B.far=de.far,B.updateMatrixWorld(),B.projectionMatrix.copy(de.projectionMatrix),B.projectionMatrix.elements[8]*=-1,B.projectionMatrix.elements[12]*=-1,he.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),he.multiply(B.projectionMatrix),he.multiply(B.matrixWorldInverse),he.multiply(i.matrixWorld),A.setFromNormalAndCoplanarPoint(N,J),A.applyMatrix4(B.matrixWorldInverse),$.set(A.normal.x,A.normal.y,A.normal.z,A.constant);let j=B.projectionMatrix;B.isOrthographicCamera?(R.x=(Math.sign($.x)+j.elements[8])/j.elements[0],R.y=(Math.sign($.y)+j.elements[9])/j.elements[5],R.z=-de.far,R.w=1):(R.x=(Math.sign($.x)+j.elements[8])/j.elements[0],R.y=(Math.sign($.y)+j.elements[9])/j.elements[5],R.z=-1,R.w=(1+j.elements[10])/j.elements[14]),$.multiplyScalar(2/$.dot(R)),j.elements[2]=$.x,j.elements[6]=$.y,B.isOrthographicCamera?(j.elements[10]=$.z-w,j.elements[14]=$.w-1):(j.elements[10]=$.z+1-w,j.elements[14]=$.w),i.visible=!1;let ve=F.getRenderTarget(),Ce=F.xr.enabled,Se=F.shadowMap.autoUpdate;F.xr.enabled=!1,F.shadowMap.autoUpdate=!1,F.setRenderTarget(Ee),F.state.buffers.depth.setMask(!0),F.autoClear===!1&&F.clear(),F.render(pe,B),F.xr.enabled=Ce,F.shadowMap.autoUpdate=Se,F.setRenderTarget(ve);let we=de.viewport;we!==void 0&&F.state.viewport(we),i.visible=!0,this.forceUpdate=!1},this.getRenderTarget=function(){return Ee},this.dispose=()=>{super.dispose(),Ee.dispose(),i.material.dispose()},this.getReflectionCamera=function(F){let pe=this._reflectionCameras.get(F);return pe===void 0&&(pe=F.clone(),this._reflectionCameras.set(F,pe)),pe}}};Qe.ReflectorShader={name:"ReflectorShader",uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},vertexShader:`
		uniform mat4 textureMatrix;
		varying vec4 vUv;

		#include <common>
		#include <logdepthbuf_pars_vertex>

		void main() {

			vUv = textureMatrix * vec4( position, 1.0 );

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

			#include <logdepthbuf_vertex>

		}`,fragmentShader:`
		uniform vec3 color;
		uniform sampler2D tDiffuse;
		varying vec4 vUv;

		#include <logdepthbuf_pars_fragment>

		float blendOverlay( float base, float blend ) {

			return( base < 0.5 ? ( 2.0 * base * blend ) : ( 1.0 - 2.0 * ( 1.0 - base ) * ( 1.0 - blend ) ) );

		}

		vec3 blendOverlay( vec3 base, vec3 blend ) {

			return vec3( blendOverlay( base.r, blend.r ), blendOverlay( base.g, blend.g ), blendOverlay( base.b, blend.b ) );

		}

		void main() {

			#include <logdepthbuf_fragment>

			vec4 base = texture2DProj( tDiffuse, vUv );
			gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`};var Ie={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};var Z=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},Ea=new Ko(-1,1,1,-1,0,1),Ht=class extends lt{constructor(){super(),this.setAttribute("position",new be([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new be([0,2,0,0,2,0],2))}},Fa=new Ht,Me=class{constructor(t){this._mesh=new k(Fa,t)}dispose(){this._mesh.geometry.dispose()}render(t){t.render(this._mesh,Ea)}get material(){return this._mesh.material}set material(t){this._mesh.material=t}};var ft=class extends Z{constructor(t,s="tDiffuse"){super(),this.textureID=s,this.uniforms=null,this.material=null,t instanceof K?(this.uniforms=t.uniforms,this.material=t):t&&(this.uniforms=xe.clone(t.uniforms),this.material=new K({name:t.name!==void 0?t.name:"unspecified",defines:Object.assign({},t.defines),uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader})),this._fsQuad=new Me(this.material)}render(t,s,i){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=i.texture),this._fsQuad.material=this.material,this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(s),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var $e=class extends Z{constructor(t,s){super(),this.scene=t,this.camera=s,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(t,s,i){let l=t.getContext(),c=t.state;c.buffers.color.setMask(!1),c.buffers.depth.setMask(!1),c.buffers.color.setLocked(!0),c.buffers.depth.setLocked(!0);let f,w;this.inverse?(f=0,w=1):(f=1,w=0),c.buffers.stencil.setTest(!0),c.buffers.stencil.setOp(l.REPLACE,l.REPLACE,l.REPLACE),c.buffers.stencil.setFunc(l.ALWAYS,f,4294967295),c.buffers.stencil.setClear(w),c.buffers.stencil.setLocked(!0),t.setRenderTarget(i),this.clear&&t.clear(),t.render(this.scene,this.camera),t.setRenderTarget(s),this.clear&&t.clear(),t.render(this.scene,this.camera),c.buffers.color.setLocked(!1),c.buffers.depth.setLocked(!1),c.buffers.color.setMask(!0),c.buffers.depth.setMask(!0),c.buffers.stencil.setLocked(!1),c.buffers.stencil.setFunc(l.EQUAL,1,4294967295),c.buffers.stencil.setOp(l.KEEP,l.KEEP,l.KEEP),c.buffers.stencil.setLocked(!0)}},ut=class extends Z{constructor(){super(),this.needsSwap=!1}render(t){t.state.buffers.stencil.setLocked(!1),t.state.buffers.stencil.setTest(!1)}};var ht=class{constructor(t,s){if(this.renderer=t,this._pixelRatio=t.getPixelRatio(),s===void 0){let i=t.getSize(new q);this._width=i.width,this._height=i.height,s=new fe(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:ce}),s.texture.name="EffectComposer.rt1"}else this._width=s.width,this._height=s.height;this.renderTarget1=s,this.renderTarget2=s.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new ft(Ie),this.copyPass.material.blending=zo,this.timer=new Yo}swapBuffers(){let t=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=t}addPass(t){this.passes.push(t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(t,s){this.passes.splice(s,0,t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(t){let s=this.passes.indexOf(t);s!==-1&&this.passes.splice(s,1)}isLastEnabledPass(t){for(let s=t+1;s<this.passes.length;s++)if(this.passes[s].enabled)return!1;return!0}render(t){this.timer.update(),t===void 0&&(t=this.timer.getDelta());let s=this.renderer.getRenderTarget(),i=!1;for(let l=0,c=this.passes.length;l<c;l++){let f=this.passes[l];if(f.enabled!==!1){if(f.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(l),f.render(this.renderer,this.writeBuffer,this.readBuffer,t,i),f.needsSwap){if(i){let w=this.renderer.getContext(),v=this.renderer.state.buffers.stencil;v.setFunc(w.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,t),v.setFunc(w.EQUAL,1,4294967295)}this.swapBuffers()}$e!==void 0&&(f instanceof $e?i=!0:f instanceof ut&&(i=!1))}}this.renderer.setRenderTarget(s)}reset(t){if(t===void 0){let s=this.renderer.getSize(new q);this._pixelRatio=this.renderer.getPixelRatio(),this._width=s.width,this._height=s.height,t=this.renderTarget1.clone(),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=t,this.renderTarget2=t.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(t,s){this._width=t,this._height=s;let i=this._width*this._pixelRatio,l=this._height*this._pixelRatio;this.renderTarget1.setSize(i,l),this.renderTarget2.setSize(i,l);for(let c=0;c<this.passes.length;c++)this.passes[c].setSize(i,l)}setPixelRatio(t){this._pixelRatio=t,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var mt=class extends Z{constructor(t,s,i=null,l=null,c=null){super(),this.scene=t,this.camera=s,this.overrideMaterial=i,this.clearColor=l,this.clearAlpha=c,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new O}render(t,s,i){let l=t.autoClear;t.autoClear=!1;let c,f;this.overrideMaterial!==null&&(f=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(t.getClearColor(this._oldClearColor),t.setClearColor(this.clearColor,t.getClearAlpha())),this.clearAlpha!==null&&(c=t.getClearAlpha(),t.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&t.clearDepth(),t.setRenderTarget(this.renderToScreen?null:i),this.clear===!0&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),t.render(this.scene,this.camera),this.clearColor!==null&&t.setClearColor(this._oldClearColor),this.clearAlpha!==null&&t.setClearAlpha(c),this.overrideMaterial!==null&&(this.scene.overrideMaterial=f),t.autoClear=l}};var la={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new O(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = clamp( texture2D( tDiffuse, vUv ), 0.0, 65504.0 ); // clamp to the half float range to prevent NaN, negative and infinite values from propagating

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};var Oe=class g extends Z{constructor(t,s=1,i,l){super(),this.strength=s,this.radius=i,this.threshold=l,this.resolution=t!==void 0?new q(t.x,t.y):new q(256,256),this.clearColor=new O(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let c=Math.round(this.resolution.x/2),f=Math.round(this.resolution.y/2);this.renderTargetBright=new fe(c,f,{type:ce,depthBuffer:!1}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let A=0;A<this.nMips;A++){let N=new fe(c,f,{type:ce,depthBuffer:!1});N.texture.name="UnrealBloomPass.h"+A,N.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(N);let J=new fe(c,f,{type:ce,depthBuffer:!1});J.texture.name="UnrealBloomPass.v"+A,J.texture.generateMipmaps=!1,this.renderTargetsVertical.push(J),c=Math.round(c/2),f=Math.round(f/2)}let w=la;this.highPassUniforms=xe.clone(w.uniforms),this.highPassUniforms.luminosityThreshold.value=l,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new K({uniforms:this.highPassUniforms,vertexShader:w.vertexShader,fragmentShader:w.fragmentShader}),this.separableBlurMaterials=[];let v=[6,10,14,18,22];c=Math.round(this.resolution.x/2),f=Math.round(this.resolution.y/2);for(let A=0;A<this.nMips;A++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(v[A])),this.separableBlurMaterials[A].uniforms.invSize.value=new q(1/c,1/f),c=Math.round(c/2),f=Math.round(f/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=s,this.compositeMaterial.uniforms.bloomRadius.value=.1;let re=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=re,this.bloomTintColors=[new X(1,1,1),new X(1,1,1),new X(1,1,1),new X(1,1,1),new X(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=xe.clone(Ie.uniforms),this.blendMaterial=new K({uniforms:this.copyUniforms,vertexShader:Ie.vertexShader,fragmentShader:Ie.fragmentShader,premultipliedAlpha:!0,blending:Fo,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new O,this._oldClearAlpha=1,this._basic=new ke,this._fsQuad=new Me(null)}dispose(){for(let t=0;t<this.renderTargetsHorizontal.length;t++)this.renderTargetsHorizontal[t].dispose();for(let t=0;t<this.renderTargetsVertical.length;t++)this.renderTargetsVertical[t].dispose();this.renderTargetBright.dispose();for(let t=0;t<this.separableBlurMaterials.length;t++)this.separableBlurMaterials[t].dispose();this.materialHighPassFilter.dispose(),this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(t,s){let i=Math.round(t/2),l=Math.round(s/2);this.renderTargetBright.setSize(i,l);for(let c=0;c<this.nMips;c++)this.renderTargetsHorizontal[c].setSize(i,l),this.renderTargetsVertical[c].setSize(i,l),this.separableBlurMaterials[c].uniforms.invSize.value=new q(1/i,1/l),i=Math.round(i/2),l=Math.round(l/2)}render(t,s,i,l,c){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let f=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),c&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=i.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=i.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let w=this.renderTargetBright;for(let v=0;v<this.nMips;v++)this._fsQuad.material=this.separableBlurMaterials[v],this.separableBlurMaterials[v].uniforms.colorTexture.value=w.texture,this.separableBlurMaterials[v].uniforms.direction.value=g.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[v]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[v].uniforms.colorTexture.value=this.renderTargetsHorizontal[v].texture,this.separableBlurMaterials[v].uniforms.direction.value=g.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[v]),t.clear(),this._fsQuad.render(t),w=this.renderTargetsVertical[v];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,c&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(i),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=f}_getSeparableBlurMaterial(t){let s=[],i=t/3;for(let f=0;f<t;f++)s.push(.39894*Math.exp(-.5*f*f/(i*i))/i);let l=[],c=[];for(let f=1;f<t;f+=2){let w=s[f],v=f+1<t?s[f+1]:0,re=w+v;l.push((f*w+(f+1)*v)/re),c.push(re)}return new K({defines:{KERNEL_PAIRS:l.length},uniforms:{colorTexture:{value:null},invSize:{value:new q(.5,.5)},direction:{value:new q(.5,.5)},centerWeight:{value:s[0]},gaussianOffsets:{value:l},gaussianWeights:{value:c}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(t){return new K({defines:{NUM_MIPS:t},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};Oe.BlurDirectionX=new q(1,0);Oe.BlurDirectionY=new q(0,1);var Xe={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var pt=class extends Z{constructor(){super(),this.isOutputPass=!0,this.uniforms=xe.clone(Xe.uniforms),this.material=new qo({name:Xe.name,uniforms:this.uniforms,vertexShader:Xe.vertexShader,fragmentShader:Xe.fragmentShader}),this._fsQuad=new Me(this.material),this._outputColorSpace=null,this._toneMapping=null}render(t,s,i){this.uniforms.tDiffuse.value=i.texture,this.uniforms.toneMappingExposure.value=t.toneMappingExposure,(this._outputColorSpace!==t.outputColorSpace||this._toneMapping!==t.toneMapping)&&(this._outputColorSpace=t.outputColorSpace,this._toneMapping=t.toneMapping,this.material.defines={},Go.getTransfer(this._outputColorSpace)===Lo&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===Bo?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===Do?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Uo?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===it?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Io?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===Oo?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===No&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(s),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var d=(g=0,t=0,s=0)=>new X(g,t,s),Ke=g=>Math.min(1,Math.max(0,g)),V=(g,t,s)=>{let i=Ke((g-t)/(s-t));return i*i*i*(i*(i*6-15)+10)};var dt=`
float azar2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(azar2(i),azar2(i+vec2(1,0)),f.x),mix(azar2(i+vec2(0,1)),azar2(i+1.),f.x),f.y);}
float nubes(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ruido(p);p=p*2.03+7.1;a*=.5;}return s;}`,Qt=.45,Ae=13.5,W=16,ca=3.1,M=g=>(g-163.8)*Qt,P=g=>(134.8-g)*Qt+Ae,qt=[[137.5,66.2],[164.5,66.2],[137.5,93.6],[164.5,93.6]],U=21.6*Qt,ye=[[166.77,39.16],[180.39,42.6],[197.33,53.87],[206.76,69.9],[208.87,82.53]],ae=[[166.12,52.63],[182.2,58.15],[192.97,69.59],[196.6,82.53]],vt=P(39.16)+1,xt=new O;function ua(g,t){let s=g.index?g.toNonIndexed():g;s.deleteAttribute("uv"),xt.set(t);let i=s.attributes.position.count,l=new Float32Array(i*3);for(let c=0;c<i;c++)xt.toArray(l,c*3);return s.setAttribute("color",new be(l,3))}var gt=(g,t,s,i,l=0,c=0,f=0)=>ua(new b(t,s,i).translate(l,c,f),g),ha=d(0,1,0);function Q(g,t,s,i=.08,l=6){let c=d().subVectors(s,t),f=new We(i,i,c.length(),l,1);return f.applyQuaternion(new Nt().setFromUnitVectors(ha,c.normalize())),ua(f.translate((t.x+s.x)/2,(t.y+s.y)/2,(t.z+s.z)/2),g)}var fa=(g,t)=>{let s=g.attributes.position.count,i=new Float32Array(s*3);xt.set(t);for(let l=0;l<s;l++)xt.toArray(i,l*3);return g.setAttribute("color",new be(i,3))};function wr(g,{alListo:t=()=>{}}={}){let s=Math.min(innerWidth,innerHeight)<600,i=new ea({canvas:g,antialias:!1,powerPreference:"high-performance",preserveDrawingBuffer:/captura/.test(location.search)});i.toneMapping=it,i.toneMappingExposure=.95,i.localClippingEnabled=!0,i.shadowMap.enabled=!0,i.shadowMap.type=Ao,i.shadowMap.autoUpdate=!1;let l=new Ot;l.fog=new ko(2895674,.0019);let c=new $o(45,1,1,1500),f=(e,o,a=!0)=>{let r=new k(Array.isArray(e)?qe(e):e,o);return r.castShadow=r.receiveShadow=a,l.add(r),r},w=oa(s),v=aa,re=null,A={value:1},N={value:new O},J=new O(.5,.5,.49),Ve=new O(.115,.13,.172),ue=new Qo(11123670,4867133,1.2);l.add(ue);let Re=new O(12833510),$=new O(9677004),_e=new O(16769983),ze=new O(11846880),R=new Gt(16777215,1);R.target.position.set(0,26,-8),R.castShadow=!0,R.shadow.mapSize.setScalar(s?1024:2048),R.shadow.normalBias=.12,R.shadow.bias=-4e-4,R.shadow.radius=3,Object.assign(R.shadow.camera,{left:-52,right:52,top:46,bottom:-40,near:10,far:230}),l.add(R,R.target);let he=new Gt(16759178,.5);he.position.set(-90,16,-40),l.add(he);let Ee=[-13,13].map(e=>{let o=new Xo(16770760,0,60,1.6);return o.position.set(e,8,12),l.add(o),o}),me=new k(new Lt(1200,32,24),new K({side:Ro,depthWrite:!1,fog:!1,uniforms:{t:{value:0},dia:A,hor:N},vertexShader:"varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:`varying vec3 d;uniform float t,dia;uniform vec3 hor;${dt}
    void main(){vec3 n=normalize(d);float h=max(n.y,0.);
      float lado=.5+.5*dot(normalize(n.xz+1e-4),normalize(vec2(-.80,-.60)));
      vec3 medio=mix(vec3(.070,.100,.165),vec3(.225,.325,.455),dia),alto=mix(vec3(.013,.024,.052),vec3(.075,.150,.290),dia);
      vec3 col=mix(hor,medio,1.-exp(-h*6.5));
      col=mix(col,alto,1.-exp(-h*h*3.2-h*.7));
      col+=mix(vec3(.30,.135,.060),vec3(.34,.22,.11),dia)*pow(lado,5.)*exp(-h*7.5);
      // cirros muy tenues, estirados por el viento
      float c=nubes(n.xz/(h+.30)*vec2(.45,2.3)+vec2(t*.003,0.));
      col+=mix(vec3(.050,.044,.050),vec3(.17,.16,.15),dia)*smoothstep(.46,.86,c)*smoothstep(.02,.14,h)*(1.-smoothstep(.35,.75,h))*(.35+.9*lado);
      col+=(azar2(gl_FragCoord.xy)-.5)*.0045;
      gl_FragColor=vec4(max(col,0.),1.);}`}));me.renderOrder=-2,l.add(me);let F=new Jo(i),pe=new Ot,de=new k(new Lt(50,32,24),me.material);pe.add(de,new k(new Pe(90,90).rotateX(-Math.PI/2).translate(0,-3,0),new ke({color:2302239})));let B=null,Ye=-1;function j(e){if(Math.abs(e-Ye)<.12&&!(e===0&&Ye>0))return;Ye=e;let o=F.fromScene(pe,0,1,100,{size:128});B?.dispose(),B=o,l.environment=o.texture}{let e=(u,h)=>{let p=Math.sin(u*127.1+h*311.7)*43758.5453;return p-Math.floor(p)},o=(u,h)=>{let p=Math.floor(u),x=Math.floor(h),z=u-p,D=h-x,_=z*z*z*(z*(z*6-15)+10),y=D*D*D*(D*(D*6-15)+10);return(e(p,x)*(1-_)+e(p+1,x)*_)*(1-y)+(e(p,x+1)*(1-_)+e(p+1,x+1)*_)*y},a=(u,h)=>{let p=0,x=.5,z=.0052,D=1,_=u+60*o(u*.006,h*.006+9);for(let H=0;H<6;H++){let le=2*o(_*z+13.7*H,h*z+5.1*H)-1,oe=1.05-Math.sqrt(le*le+.012);p+=x*oe*D,D=Math.min(1,oe*1.1),x*=.46,z*=2.07}let y=-h-250,T=Ke(y/330);return(T*(.35+.65*o(u*.0035+3,1.5))*p+.02*T)*190-3},r=new Pe(2300,640,s?300:460,s?70:110).rotateX(-Math.PI/2).translate(0,0,-560),n=r.attributes.position;for(let u=0;u<n.count;u++)n.setY(u,a(n.getX(u),n.getZ(u)));r.computeVertexNormals(),l.add(new k(r,new K({uniforms:{dia:A,hor:N},vertexShader:"varying vec3 n,w;void main(){n=normal;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:`varying vec3 n,w;uniform float dia;uniform vec3 hor;${dt}
      void main(){float g=nubes(w.xz*.09),e=nubes(vec2(w.x*.16+w.y*.05,w.z*.05+w.y*.03)),e2=nubes(vec2(w.x*.16+w.y*.05+.35,w.z*.05+w.y*.03));
        vec3 N=normalize(normalize(n)+vec3((e-e2)*2.6,0.,(g-.5)*.35));
        vec3 tierra=mix(vec3(.095,.080,.066),vec3(.165,.140,.114),g);
        float s=max(dot(N,normalize(vec3(-.72,.42,.45))),0.);
        vec3 luz=mix(vec3(.105,.130,.190),vec3(.34,.40,.50),dia)*(.55+.45*N.y)+mix(vec3(.115,.100,.110),vec3(1.55,1.22,.88),dia)*s;
        float d=length(cameraPosition-w),b=1.-exp(-d*.00085);b=clamp(b+.26*exp(-max(w.y,0.)*.05),0.,.95);
        gl_FragColor=vec4(mix(tierra*luz,hor*.92,b),1.);}`})))}let ve=new Qe(new Pe(1500,900),{textureWidth:512,textureHeight:512,multisample:0,clipBias:.002,shader:{name:"Explanada",uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},calor:{value:0},plano:{value:0},dia:A,hor:N},vertexShader:"uniform mat4 textureMatrix;varying vec4 u;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",fragmentShader:`uniform sampler2D tDiffuse;uniform float calor,plano,dia;uniform vec3 hor;varying vec4 u;varying vec3 w;${dt}
      float junta(float x,float paso,float a){float f=fwidth(x);float d=abs(fract(x/paso+.5)-.5)*paso;return 1.-smoothstep(a,a+f*1.5,d);}
      void main(){
        vec2 q=w.xz;float dist=length(cameraPosition-w);
        float n=nubes(q*.11+3.),g=nubes(q*1.4),losa=azar2(floor(q/vec2(1.5,.75)));
        float lejos=smoothstep(110.,45.,dist);
        float j=max(junta(q.x,1.5,.010),junta(q.y,.75,.010))*lejos;
        vec3 base=mix(vec3(.030,.033,.040),vec3(.190,.180,.166),dia)*(.72+.42*losa*lejos+.30*g)*(1.-.5*j);
        vec2 dn=max(abs(q-vec2(0.,-4.))-vec2(36.,11.),0.);float halo=exp(-length(dn)*.13);
        base+=base*vec3(6.,4.2,2.6)*calor*halo;
        vec3 V=normalize(cameraPosition-w);float Fr=.045+.955*pow(1.-max(V.y,0.),5.);
        float seco=smoothstep(.40,.60,n);float rug=.35+.95*seco;
        vec2 s=u.xy/u.w+(vec2(ruido(q*2.1),ruido(q*2.1+9.))-.5)*vec2(.003,.006)*rug;
        vec3 ref=vec3(0.);float W=0.;
        for(int i=0;i<11;i++){float k=(float(i)-5.)/5.;float a=1.-abs(k)*.8;ref+=min(texture2D(tDiffuse,s+vec2((azar2(q*17.+k)-.5)*.004,k*.032)*rug).rgb,vec3(3.))*a;W+=a;}
        vec3 col=base+ref/W*Fr*mix(.80,.34,seco);
        // ret\xEDcula del modelo, solo mientras se replantea
        float ej=max(junta(q.x,6.,.03),junta(q.y+8.,6.,.03))*exp(-length(q-vec2(0.,-8.))*.026);
        col+=vec3(.55,.62,.74)*ej*plano*.55;
        col=mix(col,hor*.92,1.-exp(-pow(dist*.0030,2.)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}});Object.assign(ve.material.uniforms,{dia:A,hor:N}),ve.rotation.x=-Math.PI/2,ve.position.z=-150,l.add(ve);let Ce=new Ne(d(0,-1,0),0),Se=new Ne(d(0,-1,0),0),we={value:0},Te={value:0};function se(e,o,a,r){return e.clippingPlanes=[o],e.clipShadows=!0,e.onBeforeCompile=n=>{n.uniforms.uCorte=a,n.vertexShader=n.vertexShader.replace("#include <common>",`#include <common>
varying float vAlt;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vec4 wAlt=vec4(position,1.);
#ifdef USE_INSTANCING
wAlt=instanceMatrix*wAlt;
#endif
vAlt=(modelMatrix*wAlt).y;`),n.fragmentShader=n.fragmentShader.replace("#include <common>",`#include <common>
varying float vAlt;uniform float uCorte;`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
totalEmissiveRadiance+=vec3(1.,.93,.84)*${r.toFixed(2)}*smoothstep(.34,0.,uCorte-vAlt)*step(uCorte,${vt.toFixed(1)});`)},e}let $t=se(w("concreto",{color:15262940}),Ce,we,1.1),Xt=[],Kt=e=>e>P(66.15)+.4?[118.7,159.1]:e>P(93.5)+.4?[118.7,186.1]:[118.7,204.7];for(let e=Ae;e<P(46.7)-.5;e+=ca){let[o,a]=Kt(e),r=M(a)-M(o)-.9;Xt.push(new b(r,.34,W-4.4).translate((M(o)+M(a))/2,e+.17,-W/2-1))}f(Xt.map(v),$t);let wt=[];for(let e=0;e<=7;e++)for(let o of[-3.7,-9,-14.3]){let a=M(118.7)+1.2+e*5.18,r=a<M(159)?P(46.7):a<M(186)?P(66.15):P(93.5);wt.push([a,r-.4,o])}let ma=new b(.56,1,.56).translate(0,.5,0),je=new Vt(ma,$t,wt.length),pa=new Ue;wt.forEach(([e,o,a],r)=>je.setMatrixAt(r,pa.makeScale(1,o,1).setPosition(e,0,a))),je.castShadow=je.receiveShadow=!0,je.frustumCulled=!1,l.add(je);let da=se(w("panel",{color:16776696,side:st}),Se,Te,1.5);for(let e of Wt){let o=M(Math.min(...e.map(u=>u[0]))),a=P(Math.max(...e.map(u=>u[1]))),r=new jt(e.map(([u,h])=>new q(M(u)-o,P(h)-a))),n=f(new ct(r,{depth:W,bevelEnabled:!1}).translate(0,0,-W),da);n.geometry=v(n.geometry),n.position.set(o,a,0)}let Yt=se(w("acero",{color:3882563,metalness:.75}),Se,Te,.5),Fe=[],bt=[[118.7,159.1,46.7],[164.4,185.6,66.6],[191.3,204.7,93.5]];for(let[e,o,a]of[bt[0],bt[2]]){let r=M(o)-M(e),n=(M(e)+M(o))/2;for(let u of[.06,-W-.06])Fe.push(new b(r+.3,.16,.42).translate(n,P(a)+.08,u-.06));for(let u of[M(e),M(o)])Fe.push(new b(.42,.16,W+.3).translate(u,P(a)+.08,-W/2))}for(let[e,o,a]of bt){let r=M(e)+.9,n=M(o)-.9,u=P(a),h=Math.round((n-r)/1.5);for(let p of[-1.4,-W+1.4]){for(let x=0;x<=h;x++)Fe.push(new b(.05,1.1,.05).translate(r+(n-r)*x/h,u+.55,p));for(let x of[.55,1.1])Fe.push(new b(n-r,.045,.045).translate((r+n)/2,u+x,p))}}for(let[e,o,a,r]of[[-15,-8,3.4,1.7],[-10.4,-9,2.6,1.4],[-6.6,-7,2.2,2]])Fe.push(new b(a,r,2.4).translate(e,P(46.7)+r/2,o),new We(.6,.6,.3,20).translate(e,P(46.7)+r+.1,o));f(Fe.map(v),Yt);let Mt=se(w("acero",{color:1382429,metalness:.55,roughness:.8}),Se,Te,.5);for(let[e,o,a,r]of[[119.6,47.6,158.7,134.6],[158.7,66.6,185.6,134.6],[185.6,94.4,203.8,134.6]])f(new b(M(a)-M(e),P(o)-P(r),W-4).translate((M(e)+M(a))/2,(P(o)+P(r))/2,-W/2-1),Mt);f(new b(36.4,Ae-6.2,W-4.4).translate(0,(Ae+6.2)/2,-W/2-1),Mt);let Zt=[];for(let e=0;e<=48;e++)Zt.push(gt(2763825,.07,Ae-6.4,.32,-18+e*.75,(Ae+6.3)/2,-2.6));f(Zt,se(new He({vertexColors:!0,roughness:.45,metalness:.5}),Se,Te,.5),!1);let Jt={value:0},yt=(e,o,a,r,n,u)=>new K({uniforms:{luz:Jt,corte:Te,dia:A,hor:N},vertexShader:"varying vec3 p,d;varying float alt;varying vec2 id;void main(){vec4 q=modelMatrix*vec4(position,1.);p=position;alt=q.y;id=modelMatrix[3].xy+modelMatrix[3].zz;d=transpose(mat3(modelMatrix))*(q.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*q;}",fragmentShader:`varying vec3 p,d;varying float alt;varying vec2 id;uniform float luz,corte,dia;uniform vec3 hor;${dt}
    void main(){
      if(alt>corte)discard;
      vec2 T=vec2(${e.toFixed(3)},${o.toFixed(3)}),n=vec2(${a}.,${r}.),q=(p.xy/T+.5)*n,c=floor(q),f=q-c,s=T/n;
      float h1=azar2(c+floor(id*3.)),h2=azar2(c*3.1+floor(id*5.));
      vec3 r=normalize(d),V=vec3(r.xy,max(-r.z,.02));float P=6.5;vec3 o=vec3(f*s,0.);
      vec2 a=vec2(abs(V.x)<1e-4?1e-4:V.x,abs(V.y)<1e-4?1e-4:V.y);
      vec3 t=vec3(((V.x>0.?s.x:0.)-o.x)/a.x,((V.y>0.?s.y:0.)-o.y)/a.y,P/V.z);
      float m=min(t.x,min(t.y,t.z));vec3 k=o+V*m;float z=clamp(k.z/P,0.,1.);
      vec3 col;
      if(m==t.z){float y=k.y/s.y;col=mix(vec3(.40,.33,.26),vec3(.62,.53,.43),y);
        float pan=step(.965,fract(k.x/1.2+h1));col*=1.-.35*pan;
        col*=1.-.45*step(y,.34)*step(.4,h2);}
      else if(m==t.y){
        if(V.y>0.){float l=abs(fract(k.x/2.4+.5)-.5)*2.4;col=vec3(.56,.50,.43)+vec3(.95,.86,.72)*(1.-smoothstep(.045,.085,l))*step(.1,z);}
        else col=vec3(.20,.155,.12)+vec3(.16,.13,.095)*(1.-smoothstep(.0,.6,abs(fract(k.x/2.4+.5)-.5)*2.));}
      else col=vec3(.50,.43,.35);
      // mobiliario bajo, a media profundidad
      float tm=P*.42/V.z;vec3 km=o+V*tm;
      if(tm<m&&km.x>0.&&km.x<s.x){float b=azar2(vec2(floor(km.x*1.1),c.y+h1*9.));if(km.y>0.&&km.y<.55+.75*b*step(.35,b))col=mix(col,vec3(.115,.085,.066),.88);}
      col*=mix(1.12,.72,z)*mix(.86,1.12,h2)*${u.toFixed(2)}*mix(vec3(1.06,.92,.74),vec3(.92,.97,1.),step(.72,h2))*mix(.55,1.,azar2(c*7.7+floor(id*2.)));
      float on=smoothstep(0.,.16,luz-(c.y/n.y*.4+h1*.45))*step(h2*.6+h1*.4,.66);
      float fr=.04+.96*pow(1.-clamp(-r.z,0.,1.),4.);
      vec3 cie=mix(hor,mix(vec3(.04,.06,.10),vec3(.17,.25,.38),dia),clamp(r.y*1.6+.25,0.,1.));
      col=mix(vec3(.020,.024,.032),col,on)+cie*(fr*.9+.09);
      // montantes finos y canto de losa
      float mx=abs(fract(p.x/T.x*${n}.+.5)-.5)*T.x/${n}.,my=min(f.y,1.-f.y)*s.y,w1=fwidth(p.x),w2=fwidth(p.y);
      float met=max(1.-smoothstep(.035,.035+w1,mx),1.-smoothstep(.13,.13+w2,my));
      col=mix(col,vec3(.030,.031,.035)+vec3(.05,.042,.034)*on,met);
      col+=vec3(1.,.93,.84)*smoothstep(.3,0.,corte-alt)*step(corte,${vt.toFixed(1)});
      gl_FragColor=vec4(col,1.);
    }`}),eo=new Pe(U,U),to=yt(U,U,2,3,8,.78);for(let[e,o]of qt){let a=M(e)+U/2,r=P(o)-U/2,n=new k(eo,to);n.position.set(a,r,-.3),l.add(n);for(let u of[-1,1]){let h=new k(eo,to);h.rotation.y=u*Math.PI/2,h.position.set(a+u*U/2,r,-.3-U/2),l.add(h)}for(let u of[-1,1])f(new b(U+.1,.16,W-3).translate(a,r+u*U/2,-.3-(W-3)/2),Mt)}let Ze=[];for(let[e,o]of qt){let a=M(e),r=P(o)-U;for(let n=0;n<=8;n++)Ze.push(new b(n%4?.07:.13,U,.34).translate(a+U*n/8,r+U/2,-.14));for(let n=0;n<=3;n++)Ze.push(new b(U+.12,.3,.42).translate(a+U/2,r+U*n/3,-.12));for(let n=0;n<3;n++)Ze.push(new b(U,.05,.12).translate(a+U/2,r+U*n/3+1.05,-.1))}f(Ze.map(v),Yt);let ee=72,oo=se(w("concreto",{color:16777215}),Ce,we,.8);f([new b(ee+5,.42,25).translate(0,5.95,-4),new b(ee+3,.16,27).translate(0,.06,-4),new b(ee+6,.1,30).translate(0,.02,-4)].map(v),oo);let ao=[];for(let e=0;e<=8;e++)ao.push(new We(.17,.17,5.7,14).translate(-ee/2+e*9,2.9,7.2));f(ao.map(v),oo);let ro=new k(new Pe(ee,5.6),yt(ee,5.6,9,1,36,.8));ro.position.set(0,2.94,3.2),l.add(ro);for(let e of[-1,1]){let o=new k(new Pe(18,5.6),yt(18,5.6,2,1,9,.7));o.rotation.y=e*Math.PI/2,o.position.set(e*ee/2,2.94,-5.8),l.add(o)}let so=[],Je=[];for(let e=0;e<74;e++)so.push(new b(.86,.07,5.6).translate(-36.5+e,5.68,5.7));f(so.map(v),se(w("acero",{color:9067060,metalness:0,roughness:1.4}),Ce,we,.5));for(let e=0;e<=36;e++)Je.push(new b(.07,5.5,.2).translate(-ee/2+e*ee/36,2.92,3.3));for(let e of[.25,2.7,5.6])Je.push(new b(ee,e===2.7?.08:.2,.22).translate(0,e,3.3));Je.push(new b(ee+5.2,.5,.08).translate(0,5.95,8.56)),f(Je.map(v),se(w("acero",{color:3422012,metalness:.7}),Ce,we,.5));let io=new ke({color:0});f([new b(ee+4.6,.05,.05).translate(0,5.72,8.4)],io,!1);let va=w("acero",{color:15758863,metalness:.25,emissive:16738824,emissiveIntensity:0,transparent:!0}),no=new He({vertexColors:!0,roughness:.4,metalness:.5,transparent:!0}),Be=[-.5,-5.5],L=([e,o],a)=>d(M(e),P(o),a),lo=5527390,ga=[0,1,2,3].map(e=>{let o=e<3?[ye[e],ae[e],ye[e+1]]:[ye[3],ae[3],ye[4]],a=new jt(o.map(([p,x])=>new q(M(p),P(x)))),r=new nt,n=va.clone(),u=no.clone();for(let p of Be){let x=new k(new ct(a,{depth:.22,bevelEnabled:!1}).translate(0,0,p-.1),n);x.geometry=v(x.geometry),x.castShadow=!0,r.add(x)}let h=[];for(let p=0;p<3;p++){let x=o[p],z=o[(p+1)%3];for(let D of Be)h.push(Q(13197839,L(x,D),L(z,D),.11,10));h.push(Q(lo,L(x,Be[0]),L(x,Be[1]),.08,8))}return r.add(new k(qe(h),u)),r.userData={mt:n,ma:u},l.add(r),r}),_t=[];for(let e of Be){for(let o=0;o<3;o++)_t.push(Q(13197839,L(ae[o],e),L(ae[o+1],e),.11,10));for(let[o,a]of[[ae[0],[166,66.3]],[ae[1],[181,66.3]],[ae[2],[186,75]],[ae[3],[186,85]],[ye[4],[203.5,93.6]]])_t.push(Q(lo,L(o,e),L(a,e),.07,8))}let Ct=no.clone(),xa=f(_t,Ct,!1);function co(e,o,a,r){let n=new nt,u=new nt,h=[],p=.75*a,x=Math.round(e/(1.7*a)),z=e/x,D=[[-p,-p],[p,-p],[p,p],[-p,p]];D.forEach(([E,m])=>h.push(Q(r,d(E,0,m),d(E,e,m),.07*a,5)));for(let E=0;E<x;E++)D.forEach((m,C)=>{let S=D[(C+1)%4];h.push(Q(r,d(m[0],E*z,m[1]),d(S[0],(E+1)*z,S[1]),.032*a,4),Q(r,d(m[0],E*z,m[1]),d(S[0],E*z,S[1]),.032*a,4))});let _=new He({vertexColors:!0,roughness:.5,metalness:.4}),y=[],T=.5*a,H=Math.round(o/(1.5*a)),le=o/H,oe=6.5*a;for(let E of[-T,T])y.push(Q(r,d(-o*.3,0,E),d(o,0,E),.06*a,5),Q(r,d(0,0,E),d(0,oe,0),.07*a,5));y.push(Q(r,d(0,1.3*a,0),d(o,1.1*a,0),.06*a,5));for(let E=0;E<H;E++)for(let m of[-T,T])y.push(Q(r,d(E*le,0,m),d((E+.5)*le,1.2*a,0),.028*a,4),Q(r,d((E+.5)*le,1.2*a,0),d((E+1)*le,0,m),.028*a,4));return y.push(Q(2500652,d(0,oe,0),d(o*.72,1.2*a,0),.03*a,4),Q(2500652,d(0,oe,0),d(o*.36,1.2*a,0),.03*a,4),Q(2500652,d(0,oe,0),d(-o*.28,0,0),.035*a,4),gt(7171177,o*.09,1.8*a,1.2*a,-o*.27,-.8*a,0),gt(2895926,1.4*a,1.7*a,1.1*a,.9*a,-.8*a,.9*a),Q(2500652,d(o*.58,0,0),d(o*.58,-13,0),.03*a,4),gt(3816512,.5,.8,.5,o*.58,-13.3,0)),n.add(new k(qe(h),_)),u.add(new k(qe(y),_)),u.position.y=e,n.add(u),l.add(n),{b:n,t:u}}let fo=co(62,40,1.1,9407104),uo=co(50,42,1.1,6249819);{let e=ta(501),o=[],a=[],r=[],n=[[-27,15.5,17,2.6],[27,15.5,17,2.6],[-50,4,14,5],[52,4,16,5],[-52,-14,18,6],[54,-14,20,6]];for(let[m,C,S,I]of n){for(let te of[-1,1])o.push(new b(S,.62,.24).translate(m,.31,C+te*I/2),new b(.24,.62,I).translate(m+te*S/2,.31,C));a.push(new b(S-.2,.5,I-.2).translate(m,.25,C));let G=Math.round(S*I*(s?1.6:3.4));for(let te=0;te<G;te++)r.push([m+e(-.48,.48)*S,.45,C+e(-.45,.45)*I,e(.6,1.25),e(0,6)])}for(let m of[-27,27])o.push(new b(8,.14,.9).translate(m,.52,18.2),new b(.3,.46,.8).translate(m-3,.23,18.2),new b(.3,.46,.8).translate(m+3,.23,18.2));f(o.map(v),w("concreto",{color:14276045})),f(a.map(v),w("tierra",{color:9075820}),!1);let u=new Nt,h=(m,C,S,I)=>{let G=new Vt(m,C,S.length);S.forEach(([te,Dt,Aa,Ut,Ra],za)=>G.setMatrixAt(za,new Ue().compose(d(te,Dt,Aa),u.setFromAxisAngle(ha,Ra),d(Ut,Ut,Ut)))),G.castShadow=I,G.receiveShadow=!0,G.frustumCulled=!1,l.add(G)};h(ia(),na(),r,!1);let p=sa(),x=w("tierra",{color:10127994}),z=[[-50,.4,4],[-46,.4,4.6],[48,.4,3.6],[56,.4,4.6],[-57,.4,-14],[-49,.4,-13],[50,.4,-14],[60,.4,-13],[-78,0,-34],[-66,0,-38],[-92,0,-30],[72,0,-36],[86,0,-32],[98,0,-40],[-108,0,-44],[116,0,-42],[-40,0,-42],[44,0,-46]];for(let m=0;m<2;m++){let{tronco:C,copa:S}=ra(40+m*7,{alto:9,hojas:s?240:460,hoja:1.35}),I=z.filter((G,te)=>te%2===m).map(G=>[...G,e(.8,1.25),e(0,6)]);h(C,x,I,!0),h(S,p,I,!0)}let D=[];for(let m of[-62,-40,40,62])D.push(new We(.06,.1,7,10).translate(m,3.5,11),new b(1.5,.07,.22).translate(m+.6,7,11));f(D.map(v),w("acero",{color:3027253,metalness:.7}));let _=document.createElement("canvas"),y=document.createElement("canvas");_.width=_.height=y.width=y.height=512;let T=_.getContext("2d"),H=y.getContext("2d");T.fillStyle="#b9b2a7",T.fillRect(0,0,512,512),H.fillRect(0,0,512,512);for(let m=0;m<900;m++)T.fillStyle=`rgba(${e()<.5?"70,62,54":"230,226,218"},${e(.02,.07)})`,T.fillRect(e(-40,512),e(-40,512),e(4,80),e(10,120));for(let m=0;m<4;m++){T.fillStyle="rgba(60,55,50,.35)",T.fillRect(0,m*128,512,4);for(let C=0;C<4;C++){if(e()<.14)continue;let S=C*128+34+e(-6,6),I=e(42,66),G=m*128+34;T.fillStyle="#6b655d",T.fillRect(S-4,G-4,I+8,70),T.fillStyle=`rgb(${e(26,46)},${e(32,50)},${e(42,60)})`,T.fillRect(S,G,I,62),T.fillStyle="#8d877e",T.fillRect(S+I/2-1.5,G,3,62),e()<.16&&(H.fillStyle="#b98a55",H.fillRect(S,G,I/2-2,62))}}let le=m=>{let C=new Ho(m);return C.colorSpace=jo,C.wrapS=C.wrapT=Vo,C.repeat.set(1/13,1/12),C.anisotropy=4,C};re=new He({map:le(_),emissiveMap:le(y),emissive:16777215,emissiveIntensity:0,roughness:.9,vertexColors:!0});let oe=[],E=[16777215,14206638,12884604,15130063,12040888,14266508];for(let m=0;m<5;m++)for(let C=-330-m*40;C<330+m*40;){let S=e(9,19),I=Math.round(e(2,6.4))*3+.6,G=-74-m*26+e(-4,4),te=e(9,16);if(e()>.1){let Dt=v(new b(S,I,te).translate(C+S/2,I/2,G));oe.push(fa(Dt,E[Math.floor(e(0,6))])),e()<.5&&oe.push(fa(v(new b(S*.4,2.6,te*.4).translate(C+S*.35,I+1.3,G-1)),13617341))}C+=S+e(.2,3.5)}f(oe,re,!1)}let St=new Ne(d(0,-1,0),0),Tt={value:0},ho=se(w("acero",{color:16184302,metalness:.15,emissive:16774114,emissiveIntensity:0,side:st}),St,Tt,0),wa=se(w("acero",{color:10131602,metalness:.8,side:st}),St,Tt,0),mo=58/269,po=6.18,vo=kt.flat().filter(e=>e.length>2).map(e=>e[e.length-2]),ba=(Math.min(...vo)+Math.max(...vo))/2;kt.forEach(e=>{let o=new Zo;for(let[u,...h]of e){let p=h.map((x,z)=>z%2?(176.24-x)*mo+po:(x-ba)*mo);u==="m"?o.moveTo(...p):u==="l"?o.lineTo(...p):u==="c"&&o.bezierCurveTo(...p)}let a=0,r=o.subPaths[0].getPoints();r.forEach((u,h)=>{let p=r[(h+1)%r.length];a+=u.x*p.y-p.x*u.y});let n=f(new ct(o.toShapes(a>0),{depth:.5,bevelEnabled:!1,curveSegments:8}),[ho,wa]);n.position.z=6.4});let go=[],xo=[],ie=(e,o,a)=>{go.push(e.x,e.y,e.z,o.x,o.y,o.z),xo.push(a,a+.12)},Ma=(e,o)=>e.forEach((a,r)=>{let n=e[(r+1)%e.length];ie(L(a,o),L(n,o),P(Math.max(a[1],n[1]))/57*.8)}),ya=([e,o])=>[[e,o],[e+21.6,o],[e+21.6,o+21.6],[e,o+21.6]];for(let e of[...Wt,...qt.map(ya)]){for(let o of[.05,-W])Ma(e,o);e.forEach(o=>ie(L(o,.05),L(o,-W),P(o[1])/57*.8+.04))}for(let e of Be){for(let o=0;o<4;o++)ie(L(ye[o],e),L(ye[o+1],e),.9);for(let o=0;o<3;o++)ie(L(ae[o],e),L(ae[o+1],e),.88);[[0,0],[1,1],[2,2],[3,3],[1,0],[2,1],[3,2],[4,3]].forEach(([o,a])=>ie(L(ye[o],e),L(ae[a],e),.93))}for(let e=Ae,o=0;e<P(46.7)+1;e+=ca,o++){let a=e/57*.8,r=M(118.7)-9;ie(d(r,e,.05),d(M(118.7)-.8,e,.05),a),ie(d(M(118.7),e,.05),d(M(Kt(e)[1]),e,.05),a+.04),ie(d(M(118.7),e,.05),d(M(118.7),e,-W),a+.06);for(let n=0;n<20;n++){let u=n/20*6.2832,h=(n+1)/20*6.2832;ie(d(r-.7+Math.cos(u)*.7,e+Math.sin(u)*.7,.05),d(r-.7+Math.cos(h)*.7,e+Math.sin(h)*.7,.05),a+.02)}}for(let e of[.1,6.16])for(let[o,a]of[[[-38.5,8.5],[38.5,8.5]],[[38.5,8.5],[38.5,-16.5]],[[38.5,-16.5],[-38.5,-16.5]],[[-38.5,-16.5],[-38.5,8.5]]])ie(d(o[0],e,o[1]),d(a[0],e,a[1]),e/57*.8);let Pt={u:{value:0},a:{value:0},corte:Te},At=new lt;At.setAttribute("position",new be(go,3)),At.setAttribute("d",new be(xo,1));let Rt=new Wo(At,new K({uniforms:Pt,transparent:!0,depthWrite:!1,blending:Eo,vertexShader:"attribute float d;varying float e,y;void main(){e=d;vec4 w=modelMatrix*vec4(position,1.);y=w.y;gl_Position=projectionMatrix*viewMatrix*w;}",fragmentShader:"uniform float u,a,corte;varying float e,y;void main(){if(e>u)discard;float punta=smoothstep(.10,0.,u-e)*step(u,1.05);gl_FragColor=vec4(mix(vec3(.72,.79,.90),vec3(1.6,1.5,1.35),punta),a*(.62+.38*punta)*mix(.10,1.,step(corte,y)));}"}));Rt.frustumCulled=!1,l.add(Rt);let wo=0,bo=0,Y=null,_a=Math.min(devicePixelRatio||1,1.75),et=1,Ca={r0:96,r1:130,g0:-.8,tan0:.5,tan1:.366,h0:.72,h1:.665,c0:.62},Sa={r0:104,r1:130,g0:-.7,tan0:.66,tan1:.52,h0:.6,h1:.575,c0:.52},ge=new ht(i,new fe(4,4,{type:ce,samples:4})),Mo=new Oe(new q(4,4),.035,.35,1.2);ge.addPass(new mt(l,c)),ge.addPass(Mo),ge.addPass(new pt);function Le(e){let o=g.parentElement,a=o.clientWidth,r=o.clientHeight;if(!a||!r||a===wo&&r===bo&&!e)return;wo=a,bo=r;let n=a/r,u=n<1.05,h=_a*et;Y=u?Sa:Ca,i.setPixelRatio(h),i.setSize(a,r,!1),ge.setPixelRatio(h),ge.setSize(a,r),Mo.setSize(a*h/2,r*h/2),ve.getRenderTarget().setSize(Math.round(a*h*.6),Math.round(r*h*.6)),c.aspect=n,Y.c1=u?.5:.5+.18*Ke((n-1.05)/.5),Y.esc=u?Math.max(1,.262/n/Y.tan1):1,fo.b.position.set(u?27:36,0,-44),uo.b.position.set(u?-44:-74,0,-90)}let zt=9.5,Ta=0,Pa=0,yo=0,_o=0,ne=0,Co=0,Et=!1;function tt(e){let o=V(e,0,8),a=V(e,7.6,11),r=ne*ne*(3-2*ne),n=(y,T)=>y+(T-y)*o,u=Y.g0*(1-o)+(Math.sin((e-7.6)*.16)*.035+yo*.075)*a,h=n(Y.r0,Y.r1)*(1+1.05*r),p=n(1.7,2.2)+(.5-_o*.5)*1.1*a+7*r;c.position.set(Math.sin(u)*h,p,Math.cos(u)*h),c.lookAt(0,p,0),c.fov=2*Math.atan(n(Y.tan0,Y.tan1*Y.esc))*180/Math.PI,c.updateProjectionMatrix(),c.projectionMatrix.elements[8]=1-2*(n(Y.c0,Y.c1)*(1-r)+.5*r),c.projectionMatrix.elements[9]=2*(n(Y.h0,Y.h1)*(1-r)+.5*r)-1,c.projectionMatrixInverse.copy(c.projectionMatrix).invert(),we.value=Ce.constant=V(e,.7,4.7)*(vt+2),Te.value=Se.constant=V(e,2.5,6.5)*(vt+2),Tt.value=St.constant=po+V(e,5.9,7.3)*7,(e<zt||!Et||Math.abs(ne-Co)>.02)&&(Et=e>=zt,Co=ne,i.shadowMap.needsUpdate=!0),Pt.u.value=Ke(e/2.3)*1.12,Pt.a.value=V(e,0,.5)*(1-V(e,5.2,7)),Rt.visible=e<7,Jt.value=V(e,5.6,9.4)*1.05*(1-V(ne,.5,1)),ga.forEach((y,T)=>{let H=V(e,5+T*.42,6.5+T*.42);y.visible=H>0,y.position.y=-1.6*(1-H),y.userData.mt.opacity=y.userData.ma.opacity=H,y.userData.mt.transparent=y.userData.ma.transparent=H<1,y.userData.mt.emissiveIntensity=.13*V(e,6.8,8.4)}),Ct.opacity=V(e,4.6,5.8),Ct.transparent=e<5.8,xa.visible=e>4.6;let x=V(e,4.2,5.8),z=V(e,6.2,8.2),D=V(e,1.6,9.4)*(1-V(ne,.2,.95)),_=1-D;A.value=_,N.value.copy(Ve).lerp(J,_),l.fog.color.copy(N.value),ue.color.copy($).lerp(Re,_),ue.intensity=.42+.1*_,j(_),l.environmentIntensity=2.3-1.2*_,re.emissiveIntensity=.55*(1-_),R.color.copy(ze).lerp(_e,_),R.intensity=.85+2*_,R.position.set(-86+34*_,58+30*_,70),he.intensity=.28+.5*_,Ee.forEach(y=>y.intensity=z*20),ve.material.uniforms.calor.value=x*.12,ve.material.uniforms.plano.value=V(e,0,.9)*(1-V(e,3.4,5.6)),io.color.setRGB(.75*x,.64*x,.5*x),ho.emissiveIntensity=.6*V(e,7.4,9.4),fo.t.rotation.y=.34+.16*Math.sin(e*.07),uo.t.rotation.y=2.7+.14*Math.sin(e*.06+1),me.material.uniforms.t.value=e}let De=0,ot=0,Ft=0,at=!0,Ge=!1,So=!0,To=0,Bt=0,rt=()=>{!Ft&&at&&!Ge&&!document.hidden&&(ot=0,Ft=requestAnimationFrame(Po))};function Po(e){let o=ot?(e-ot)/1e3:0;if(ot=e,De+=Math.min(o,.05)*(De<zt?1+7*ne:1),Le(),tt(De),ge.render(),So&&(So=!1,t()),o&&o<.5&&(Bt+=o,++To===40)){let a=Bt/40;To=Bt=0,a>.026&&et>.5&&(et=Math.max(.5,et*(a>.045?.7:.84)),Le(!0))}Ft=at&&!Ge&&!document.hidden?requestAnimationFrame(Po):0}return document.addEventListener("visibilitychange",rt),new ResizeObserver(()=>{Ge&&(Le(),tt(De),ge.render())}).observe(g.parentElement),Le(),{empezar:rt,pausar(e){Ge=e,rt()},cursor(e,o){Ta=e,Pa=o},bajar(e){ne=Ke(e)},activa(e){at!==e&&(at=e,rt())},fijar(e,o=0){Ge=!0,Et=!1,De=e,ne=o,yo=_o=0,Le(),tt(De),ge.render()},rendimiento(e=30){let o=i.getContext(),a=new Uint8Array(4),r=performance.now();for(let n=0;n<e;n++)tt(14+n/60),ge.render(),o.readPixels(0,0,1,1,o.RGBA,o.UNSIGNED_BYTE,a);return{ms:(performance.now()-r)/e,dpr:i.getPixelRatio()}}}}export{wr as crearPortada};
