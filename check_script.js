AFRAME.registerComponent('obvious-animal-motion', {
      init: function () {
        this.modelEl = this.el.querySelector('a-gltf-model');
        this.model = null;
        this.mixers = [];
        this.animalMotions = [];
        this.waveParts = [];
        this.elapsed = 0;
        this.markerVisible = false;
        this.modelReady = false;
        this.animationsStarted = false;

        this.el.addEventListener('markerFound', () => {
          this.markerVisible = true;
          this.playModelAnimations();
        });

        this.el.addEventListener('markerLost', () => {
          this.markerVisible = false;
          this.pauseModelAnimations();
        });

        if (this.modelEl) {
          this.modelEl.addEventListener('model-loaded', () => {
            this.prepareAnimalMotions();
            if (this.markerVisible) this.playModelAnimations();
          });
        }
      },

      prepareAnimalMotions: function () {
        this.model = this.modelEl.getObject3D('mesh');
        if (!this.model || this.modelReady) return;

        this.modelReady = true;
        this.animalMotions = [];
        this.waveParts = [];

        // 以 v13 为基础：保留前两只青蛙的原有水平转圈。
        this.addAnimalMotion('frogPivot_A_horizontal_spin', 'frog-horizontal-spin', 0.0);
        this.addAnimalMotion('frogPivot_B_horizontal_spin', 'frog-horizontal-spin', 1.3);

        // 离灰色小动物最远、面对木板/黑板的那只青蛙（第3只）改成上下跳。
        // 它旁边的椅子要静止不动，所以先把椅子从旋转组里拆出来，只让青蛙自己跳。
        this.detachStaticObject('柱体.075');
        this.addAnimalMotion('骨架.002', 'frog-far-hop', 2.4);

        // 灰色猫/熊猫：保留摇头晃脑。
        this.addAnimalMotion('骨架.003', 'gray-cat-body-bob', 0.6);
        this.addAnimalMotion('头部', 'gray-cat-head-swing', 0.2);

        // 猫厨师保留摆动/挥手。
        this.addAnimalMotion('骨架.004', 'cat-chef-dance', 1.7);
        this.addWavePart('猫右臂', 1, 0.1);
        this.addWavePart('猫左臂', -1, 0.7);

        this.model.traverse((node) => {
          if (!node.name) return;
          if (node.name.indexOf('猫右臂') !== -1 && !this.waveParts.some(p => p.object === node)) {
            this.captureWavePart(node, 1, 0.1);
          }
          if (node.name.indexOf('猫左臂') !== -1 && !this.waveParts.some(p => p.object === node)) {
            this.captureWavePart(node, -1, 0.7);
          }
        });
      },

      detachStaticObject: function (name) {
        const object = this.model.getObjectByName(name);
        if (!object || !object.parent) return;
        // 保持当前世界位置，只改变父级，这样椅子会静止不动。
        this.model.attach(object);
      },

      addAnimalMotion: function (name, type, phase) {
        const object = this.model.getObjectByName(name);
        if (!object) return;
        this.animalMotions.push({
          object,
          type,
          phase,
          basePosition: object.position.clone(),
          baseQuaternion: object.quaternion.clone(),
          baseScale: object.scale.clone()
        });
      },

      addWavePart: function (name, side, phase) {
        const object = this.model.getObjectByName(name);
        if (!object) return;
        this.captureWavePart(object, side, phase);
      },

      captureWavePart: function (object, side, phase) {
        this.waveParts.push({
          object,
          side,
          phase,
          baseQuaternion: object.quaternion.clone()
        });
      },

      playModelAnimations: function () {
        if (!this.modelReady) return;
        if (this.animationsStarted) return;

        const clips = this.model.animations || [];
        if (clips.length > 0) {
          const mixer = new THREE.AnimationMixer(this.model);
          clips.forEach((clip) => {
            const action = mixer.clipAction(clip);
            action.reset();
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.play();
          });
          this.mixers.push(mixer);
        }

        this.animationsStarted = true;
      },

      pauseModelAnimations: function () {
        this.mixers.forEach((mixer) => mixer.stopAllAction());
        this.mixers = [];
        this.animationsStarted = false;
      },

      tick: function (time, deltaTime) {
        if (!this.modelReady || !this.markerVisible) return;

        const dt = Math.min(deltaTime / 1000, 0.05);
        this.elapsed += dt;
        this.mixers.forEach((mixer) => mixer.update(dt));

        const t = this.elapsed;
        this.animalMotions.forEach((item) => {
          const obj = item.object;
          const p = item.phase;

          obj.position.copy(item.basePosition);
          obj.quaternion.copy(item.baseQuaternion);
          obj.scale.copy(item.baseScale);

          if (item.type === 'frog-horizontal-spin') {
            // 水平方向原地转圈：三只青蛙和对应椅子一起转，不会出现只有一只动。
            obj.rotateY(t * 7.8 + p);
          }

          if (item.type === 'frog-far-hop') {
            // 离灰色小动物最远、面对木板/黑板的那只青蛙：自己上下跳，旁边椅子不动。
            obj.position.y += Math.abs(Math.sin(t * 5.8 + p)) * 0.32;
            obj.rotateZ(Math.sin(t * 7.0 + p) * 0.10);
            obj.rotateX(Math.sin(t * 6.0 + p) * 0.08);
          }

          if (item.type === 'gray-cat-body-bob') {
            obj.position.y += Math.sin(t * 3.0 + p) * 0.04;
            obj.rotateZ(Math.sin(t * 4.0 + p) * 0.06);
            obj.rotateY(Math.sin(t * 3.4 + p) * 0.16);
          }

          if (item.type === 'gray-cat-head-swing') {
            obj.rotateY(Math.sin(t * 7.5 + p) * 0.95);
            obj.rotateX(Math.sin(t * 5.8 + p) * 0.26);
            obj.rotateZ(Math.sin(t * 6.2 + p) * 0.18);
          }

          if (item.type === 'cat-chef-dance') {
            obj.position.y += Math.abs(Math.sin(t * 4.6 + p)) * 0.18;
            obj.position.x += Math.sin(t * 2.6 + p) * 0.12;
            obj.rotateY(Math.sin(t * 4.8 + p) * 0.75);
            obj.rotateZ(Math.sin(t * 6.0 + p) * 0.28);
          }
        });

        this.waveParts.forEach((part) => {
          const obj = part.object;
          obj.quaternion.copy(part.baseQuaternion);
          obj.rotateZ(part.side * Math.sin(t * 8.0 + part.phase) * 1.15);
          obj.rotateX(Math.sin(t * 6.5 + part.phase) * 0.42);
        });
      }
    });
  