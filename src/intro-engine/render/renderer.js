// WebGL2 cel-shaded, textured, instanced, wireframe, road, and billboard renderer.
// Tracks draw calls per frame and performs zero per-frame heap allocations.

import { mat4, vec3 } from '../core/math.js';
import { createProgram, deleteProgram } from '../gl/program.js';
import { DEFAULT_OUTLINE_PX } from './outline.js';
import { PALETTE_RGB } from './palette.js';
import {
  BILLBOARD_FRAG,
  BILLBOARD_VERT,
  OUTLINE_FRAG,
  OUTLINE_INSTANCED_VERT,
  OUTLINE_VERT,
  ROAD_FRAG,
  ROAD_VERT,
  TOON_FRAG,
  TOON_INSTANCED_VERT,
  TOON_VERT,
  WIRE_INSTANCED_VERT,
  WIRE_VERT,
} from './shaders.js';

export class Renderer {
  constructor() {
    this.toon = null;
    this.toonInst = null;
    this.outline = null;
    this.outlineInst = null;
    this.wire = null;
    this.wireInst = null;
    this.road = null;
    this.billboard = null;

    this.keyLightDir = vec3.create(0.48, 0.78, 0.56);
    vec3.normalize(this.keyLightDir, this.keyLightDir);

    this._normalMat = new Float32Array(9);
    this._viewport = new Float32Array(2);
    this._camRight = new Float32Array(3);
    this._camUp = new Float32Array(3);
    this.outlinePx = DEFAULT_OUTLINE_PX;
    this.wireframe = false;
    this.drawCalls = 0;
    this._fallbackTex = null;
  }

  init(gl, warmupMesh = null, warmupInstMesh = null, warmupRoadMesh = null, warmupBillboardVao = null) {
    const toonUniforms = [
      'uViewProj',
      'uModel',
      'uNormalMat',
      'uKeyLightDir',
      'uCameraPos',
      'uTint',
      'uBandHigh',
      'uBandMid',
      'uBandLow',
      'uRimColor',
      'uEmissive',
      'uUseTexture',
      'uTexture',
    ];
    this.toon = createProgram(gl, TOON_VERT, TOON_FRAG, toonUniforms);
    this.toonInst = createProgram(gl, TOON_INSTANCED_VERT, TOON_FRAG, toonUniforms);

    const outlineUniforms = [
      'uViewProj',
      'uModel',
      'uNormalMat',
      'uViewport',
      'uOutlinePx',
      'uOutlineColor',
    ];
    this.outline = createProgram(gl, OUTLINE_VERT, OUTLINE_FRAG, outlineUniforms);
    this.outlineInst = createProgram(gl, OUTLINE_INSTANCED_VERT, OUTLINE_FRAG, outlineUniforms);

    this.wire = createProgram(gl, WIRE_VERT, OUTLINE_FRAG, ['uViewProj', 'uModel', 'uOutlineColor']);
    this.wireInst = createProgram(gl, WIRE_INSTANCED_VERT, OUTLINE_FRAG, ['uViewProj', 'uOutlineColor']);

    this.road = createProgram(gl, ROAD_VERT, ROAD_FRAG, [
      'uViewProj',
      'uModel',
      'uCameraPos',
      'uHeadlightX',
      'uHeadlightIntensity',
      'uCenterSpotIntensity',
      'uColorDark',
      'uColorMid',
      'uColorLight',
      'uWheelFront',
      'uWheelRear',
      'uTruckCenterX',
      'uParcelShadow',
      'uTruckShadowActive',
    ]);

    this.billboard = createProgram(gl, BILLBOARD_VERT, BILLBOARD_FRAG, [
      'uViewProj',
      'uCamRight',
      'uCamUp',
      'uColor',
    ]);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(PALETTE_RGB.BG[0], PALETTE_RGB.BG[1], PALETTE_RGB.BG[2], 1.0);

    // 1x1 white texture fallback so sampler2D uTexture is always bound and complete.
    this._fallbackTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this._fallbackTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([242, 242, 242, 255]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null);

    if (warmupMesh) {
      this._warmup(gl, warmupMesh, warmupInstMesh, warmupRoadMesh || warmupMesh, warmupBillboardVao);
    }
  }

  _warmup(gl, mesh, instMesh, roadMesh, billboardVao) {
    const idMat = mat4.create();
    mat4.normalFromMat4(this._normalMat, idMat);
    this._viewport[0] = 64;
    this._viewport[1] = 64;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const warmToon = (prog, targetMesh, instanced) => {
      gl.bindVertexArray(targetMesh.vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this._fallbackTex);
      gl.cullFace(gl.BACK);
      gl.useProgram(prog.program);
      gl.uniformMatrix4fv(prog.uniforms.uViewProj, false, idMat);
      if (prog.uniforms.uModel) gl.uniformMatrix4fv(prog.uniforms.uModel, false, idMat);
      if (prog.uniforms.uNormalMat) gl.uniformMatrix3fv(prog.uniforms.uNormalMat, false, this._normalMat);
      gl.uniform3fv(prog.uniforms.uKeyLightDir, this.keyLightDir);
      gl.uniform3f(prog.uniforms.uCameraPos, 0, 0, 5);
      gl.uniform3f(prog.uniforms.uTint, 0, 0, 0);
      gl.uniform3fv(prog.uniforms.uBandHigh, PALETTE_RGB.WHITE);
      gl.uniform3fv(prog.uniforms.uBandMid, PALETTE_RGB.LIGHT);
      gl.uniform3fv(prog.uniforms.uBandLow, PALETTE_RGB.MID);
      gl.uniform3fv(prog.uniforms.uRimColor, PALETTE_RGB.WHITE);
      gl.uniform1f(prog.uniforms.uEmissive, 0);
      gl.uniform1f(prog.uniforms.uUseTexture, 0);
      gl.uniform1i(prog.uniforms.uTexture, 0);
      if (instanced) {
        if (targetMesh.instanceVbo) {
          gl.bindBuffer(gl.ARRAY_BUFFER, targetMesh.instanceVbo);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, idMat);
        }
        gl.drawElementsInstanced(gl.TRIANGLES, targetMesh.indexCount, targetMesh.indexType, 0, 1);
      } else {
        gl.drawElements(gl.TRIANGLES, targetMesh.indexCount, targetMesh.indexType, 0);
      }
    };

    const warmOutline = (prog, targetMesh, instanced) => {
      if (!targetMesh.outlineVbo) return;
      gl.bindVertexArray(targetMesh.vao);
      gl.cullFace(gl.FRONT);
      gl.useProgram(prog.program);
      gl.uniformMatrix4fv(prog.uniforms.uViewProj, false, idMat);
      if (prog.uniforms.uModel) gl.uniformMatrix4fv(prog.uniforms.uModel, false, idMat);
      if (prog.uniforms.uNormalMat) gl.uniformMatrix3fv(prog.uniforms.uNormalMat, false, this._normalMat);
      gl.uniform2fv(prog.uniforms.uViewport, this._viewport);
      gl.uniform1f(prog.uniforms.uOutlinePx, this.outlinePx);
      gl.uniform3fv(prog.uniforms.uOutlineColor, PALETTE_RGB.INK);
      if (instanced) {
        gl.drawElementsInstanced(gl.TRIANGLES, targetMesh.indexCount, targetMesh.indexType, 0, 1);
      } else {
        gl.drawElements(gl.TRIANGLES, targetMesh.indexCount, targetMesh.indexType, 0);
      }
    };

    warmToon(this.toon, mesh, false);
    warmOutline(this.outline, mesh, false);
    if (instMesh) {
      warmToon(this.toonInst, instMesh, true);
      warmOutline(this.outlineInst, instMesh, true);
    }

    gl.bindVertexArray(roadMesh.vao);
    gl.cullFace(gl.BACK);
    gl.useProgram(this.road.program);
    gl.uniformMatrix4fv(this.road.uniforms.uViewProj, false, idMat);
    gl.uniformMatrix4fv(this.road.uniforms.uModel, false, idMat);
    gl.uniform3f(this.road.uniforms.uCameraPos, 0, 1, 5);
    gl.uniform1f(this.road.uniforms.uHeadlightX, 0);
    gl.uniform1f(this.road.uniforms.uHeadlightIntensity, 0);
    gl.uniform1f(this.road.uniforms.uCenterSpotIntensity, 0);
    gl.uniform3fv(this.road.uniforms.uColorDark, PALETTE_RGB.DARK);
    gl.uniform3fv(this.road.uniforms.uColorMid, PALETTE_RGB.MID);
    gl.uniform3fv(this.road.uniforms.uColorLight, PALETTE_RGB.LIGHT);
    gl.uniform3f(this.road.uniforms.uWheelFront, 0, 0, 1);
    gl.uniform3f(this.road.uniforms.uWheelRear, -4, 0, 0.9);
    gl.uniform1f(this.road.uniforms.uTruckCenterX, 0);
    gl.uniform3f(this.road.uniforms.uParcelShadow, 0, 0, 9);
    gl.uniform1f(this.road.uniforms.uTruckShadowActive, 0);
    gl.drawElements(gl.TRIANGLES, roadMesh.indexCount, roadMesh.indexType, 0);

    if (billboardVao) {
      gl.bindVertexArray(billboardVao);
      gl.useProgram(this.billboard.program);
      gl.uniformMatrix4fv(this.billboard.uniforms.uViewProj, false, idMat);
      gl.uniform3f(this.billboard.uniforms.uCamRight, 1, 0, 0);
      gl.uniform3f(this.billboard.uniforms.uCamUp, 0, 1, 0);
      gl.uniform3fv(this.billboard.uniforms.uColor, PALETTE_RGB.LIGHT);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    }

    gl.bindVertexArray(null);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  beginFrame(glState) {
    const { gl, width, height } = glState;
    this.drawCalls = 0;
    gl.viewport(0, 0, width, height);
    gl.clearColor(PALETTE_RGB.BG[0], PALETTE_RGB.BG[1], PALETTE_RGB.BG[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  drawRoad(glState, roadMesh, roadModelMat, camera, roadParams) {
    const {
      headlightX,
      headlightIntensity,
      centerSpotIntensity = 0,
      frontWheelX = 0,
      frontWheelLift = 0,
      frontTrackHalfZ = 1.0,
      rearWheelX = 0,
      rearWheelLift = 0,
      rearTrackHalfZ = 0.92,
      truckCenterX = 0,
      parcelX = 0,
      parcelZ = 0,
      parcelHeight = 5,
      truckShadowActive = 1,
    } = roadParams;
    const { gl } = glState;
    gl.cullFace(gl.BACK);
    gl.depthFunc(gl.LESS);
    gl.bindVertexArray(roadMesh.vao);
    gl.useProgram(this.road.program);
    gl.uniformMatrix4fv(this.road.uniforms.uViewProj, false, camera.viewProj);
    gl.uniformMatrix4fv(this.road.uniforms.uModel, false, roadModelMat);
    gl.uniform3fv(this.road.uniforms.uCameraPos, camera.position);
    gl.uniform1f(this.road.uniforms.uHeadlightX, headlightX);
    gl.uniform1f(this.road.uniforms.uHeadlightIntensity, headlightIntensity);
    gl.uniform1f(this.road.uniforms.uCenterSpotIntensity, centerSpotIntensity);
    gl.uniform3fv(this.road.uniforms.uColorDark, PALETTE_RGB.DARK);
    gl.uniform3fv(this.road.uniforms.uColorMid, PALETTE_RGB.MID);
    gl.uniform3fv(this.road.uniforms.uColorLight, PALETTE_RGB.LIGHT);
    gl.uniform3f(this.road.uniforms.uWheelFront, frontWheelX, frontWheelLift, frontTrackHalfZ);
    gl.uniform3f(this.road.uniforms.uWheelRear, rearWheelX, rearWheelLift, rearTrackHalfZ);
    gl.uniform1f(this.road.uniforms.uTruckCenterX, truckCenterX);
    gl.uniform3f(this.road.uniforms.uParcelShadow, parcelX, parcelZ, parcelHeight);
    gl.uniform1f(this.road.uniforms.uTruckShadowActive, truckShadowActive);
    gl.drawElements(gl.TRIANGLES, roadMesh.indexCount, roadMesh.indexType, 0);
    this.drawCalls += 1;
    gl.bindVertexArray(null);
  }

  drawMesh(glState, mesh, modelMat, camera, tintRgb = null, emissive = 0.0, texture = null) {
    const { gl, width, height } = glState;

    if (this.wireframe && mesh.wireVao) {
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(mesh.wireVao);
      gl.useProgram(this.wire.program);
      gl.uniformMatrix4fv(this.wire.uniforms.uViewProj, false, camera.viewProj);
      gl.uniformMatrix4fv(this.wire.uniforms.uModel, false, modelMat);
      gl.uniform3fv(this.wire.uniforms.uOutlineColor, PALETTE_RGB.WHITE);
      gl.drawElements(gl.LINES, mesh.wireIndexCount, mesh.indexType, 0);
      this.drawCalls += 1;
      gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(null);
      return;
    }

    mat4.normalFromMat4(this._normalMat, modelMat);
    gl.bindVertexArray(mesh.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture || this._fallbackTex);

    gl.cullFace(gl.BACK);
    gl.depthFunc(gl.LESS);
    gl.useProgram(this.toon.program);
    gl.uniformMatrix4fv(this.toon.uniforms.uViewProj, false, camera.viewProj);
    gl.uniformMatrix4fv(this.toon.uniforms.uModel, false, modelMat);
    gl.uniformMatrix3fv(this.toon.uniforms.uNormalMat, false, this._normalMat);
    gl.uniform3fv(this.toon.uniforms.uKeyLightDir, this.keyLightDir);
    gl.uniform3fv(this.toon.uniforms.uCameraPos, camera.position);
    if (tintRgb) {
      gl.uniform3fv(this.toon.uniforms.uTint, tintRgb);
    } else {
      gl.uniform3f(this.toon.uniforms.uTint, 1, 1, 1);
    }
    gl.uniform3fv(this.toon.uniforms.uBandHigh, PALETTE_RGB.WHITE);
    gl.uniform3fv(this.toon.uniforms.uBandMid, PALETTE_RGB.LIGHT);
    gl.uniform3fv(this.toon.uniforms.uBandLow, PALETTE_RGB.MID);
    gl.uniform3fv(this.toon.uniforms.uRimColor, PALETTE_RGB.WHITE);
    gl.uniform1f(this.toon.uniforms.uEmissive, emissive);
    gl.uniform1f(this.toon.uniforms.uUseTexture, texture ? 1.0 : 0.0);
    gl.uniform1i(this.toon.uniforms.uTexture, 0);
    gl.drawElements(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0);
    this.drawCalls += 1;

    if (mesh.outlineVbo) {
      this._viewport[0] = width;
      this._viewport[1] = height;
      gl.cullFace(gl.FRONT);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(this.outline.program);
      gl.uniformMatrix4fv(this.outline.uniforms.uViewProj, false, camera.viewProj);
      gl.uniformMatrix4fv(this.outline.uniforms.uModel, false, modelMat);
      gl.uniformMatrix3fv(this.outline.uniforms.uNormalMat, false, this._normalMat);
      gl.uniform2fv(this.outline.uniforms.uViewport, this._viewport);
      gl.uniform1f(this.outline.uniforms.uOutlinePx, this.outlinePx);
      gl.uniform3fv(this.outline.uniforms.uOutlineColor, PALETTE_RGB.INK);
      gl.drawElements(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0);
      this.drawCalls += 1;
    }

    gl.bindVertexArray(null);
  }

  drawInstancedMesh(glState, mesh, instanceCount, camera, tintRgb = null, emissive = 0.0, texture = null) {
    if (instanceCount <= 0) return;
    const { gl, width, height } = glState;

    if (this.wireframe && mesh.wireVao) {
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(mesh.wireVao);
      gl.useProgram(this.wireInst.program);
      gl.uniformMatrix4fv(this.wireInst.uniforms.uViewProj, false, camera.viewProj);
      gl.uniform3fv(this.wireInst.uniforms.uOutlineColor, PALETTE_RGB.WHITE);
      gl.drawElementsInstanced(gl.LINES, mesh.wireIndexCount, mesh.indexType, 0, instanceCount);
      this.drawCalls += 1;
      gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(null);
      return;
    }

    gl.bindVertexArray(mesh.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture || this._fallbackTex);

    gl.cullFace(gl.BACK);
    gl.depthFunc(gl.LESS);
    gl.useProgram(this.toonInst.program);
    gl.uniformMatrix4fv(this.toonInst.uniforms.uViewProj, false, camera.viewProj);
    gl.uniform3fv(this.toonInst.uniforms.uKeyLightDir, this.keyLightDir);
    gl.uniform3fv(this.toonInst.uniforms.uCameraPos, camera.position);
    if (tintRgb) {
      gl.uniform3fv(this.toonInst.uniforms.uTint, tintRgb);
    } else {
      gl.uniform3f(this.toonInst.uniforms.uTint, 1, 1, 1);
    }
    gl.uniform3fv(this.toonInst.uniforms.uBandHigh, PALETTE_RGB.WHITE);
    gl.uniform3fv(this.toonInst.uniforms.uBandMid, PALETTE_RGB.LIGHT);
    gl.uniform3fv(this.toonInst.uniforms.uBandLow, PALETTE_RGB.MID);
    gl.uniform3fv(this.toonInst.uniforms.uRimColor, PALETTE_RGB.WHITE);
    gl.uniform1f(this.toonInst.uniforms.uEmissive, emissive);
    gl.uniform1f(this.toonInst.uniforms.uUseTexture, texture ? 1.0 : 0.0);
    gl.uniform1i(this.toonInst.uniforms.uTexture, 0);
    gl.drawElementsInstanced(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0, instanceCount);
    this.drawCalls += 1;

    if (mesh.outlineVbo) {
      this._viewport[0] = width;
      this._viewport[1] = height;
      gl.cullFace(gl.FRONT);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(this.outlineInst.program);
      gl.uniformMatrix4fv(this.outlineInst.uniforms.uViewProj, false, camera.viewProj);
      gl.uniform2fv(this.outlineInst.uniforms.uViewport, this._viewport);
      gl.uniform1f(this.outlineInst.uniforms.uOutlinePx, this.outlinePx);
      gl.uniform3fv(this.outlineInst.uniforms.uOutlineColor, PALETTE_RGB.INK);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0, instanceCount);
      this.drawCalls += 1;
    }

    gl.bindVertexArray(null);
  }

  drawBillboards(glState, vao, count, camera, colorRgb) {
    if (count <= 0) return;
    const { gl } = glState;

    // Extract camera right (column 0 of view row) and up from view matrix rows
    const v = camera.view;
    this._camRight[0] = v[0];
    this._camRight[1] = v[4];
    this._camRight[2] = v[8];
    this._camUp[0] = v[1];
    this._camUp[1] = v[5];
    this._camUp[2] = v[9];

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    gl.bindVertexArray(vao);
    gl.useProgram(this.billboard.program);
    gl.uniformMatrix4fv(this.billboard.uniforms.uViewProj, false, camera.viewProj);
    gl.uniform3fv(this.billboard.uniforms.uCamRight, this._camRight);
    gl.uniform3fv(this.billboard.uniforms.uCamUp, this._camUp);
    gl.uniform3fv(this.billboard.uniforms.uColor, colorRgb);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    this.drawCalls += 1;

    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  dispose(gl) {
    if (!gl) return;
    if (this._fallbackTex) {
      gl.deleteTexture(this._fallbackTex);
      this._fallbackTex = null;
    }
    deleteProgram(gl, this.toon);
    deleteProgram(gl, this.toonInst);
    deleteProgram(gl, this.outline);
    deleteProgram(gl, this.outlineInst);
    deleteProgram(gl, this.wire);
    deleteProgram(gl, this.wireInst);
    deleteProgram(gl, this.road);
    deleteProgram(gl, this.billboard);
    this.toon = null;
    this.toonInst = null;
    this.outline = null;
    this.outlineInst = null;
    this.wire = null;
    this.wireInst = null;
    this.road = null;
    this.billboard = null;
  }
}
