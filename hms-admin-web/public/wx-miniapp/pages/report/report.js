const app = getApp();

function api(base, path, method, data) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: base + path,
      method: method || 'GET',
      data: data || {},
      header: { 'Content-Type': 'application/json' },
      success(res) {
        resolve(res.data || {});
      },
      fail(err) {
        reject(err);
      }
    });
  });
}

Page({
  data: {
    phase: 'loading', // loading | bind | result | error
    msg: '',
    no: '',
    phone4: '',
    ticket: '',
    person: null,
    items: [],
    conclusion: '',
    reportReady: false,
    reportStatusName: ''
  },

  onLoad(query) {
    this.base = app.globalData.config.baseUrl;
    if (query && query.no) this.setData({ no: query.no });
    this.login();
  },

  // 1. 微信登录：code → openid → 已绑定直接出报告
  login() {
    wx.login({
      success: (r) => {
        if (!r.code) {
          this.setData({ phase: 'error', msg: '微信登录失败，请重试' });
          return;
        }
        api(this.base, '/c/wx/miniapp/login', 'POST', { code: r.code })
          .then((j) => {
            if (j.code !== '0') {
              // 后端未配置 AppID / AppSecret：降级到手机号校验，仍可查询
              this.setData({ phase: 'bind', msg: j.message || '请填写体检号完成查询' });
              return;
            }
            const d = j.data || {};
            if (d.bound && d.token) {
              app.globalData.token = d.token;
              app.globalData.no = d.no;
              this.setData({ ticket: '', no: d.no || this.data.no });
              this.loadData(d.token);
              return;
            }
            this.setData({ phase: 'bind', ticket: d.ticket || '', msg: '首次使用请填写体检号与手机号后四位' });
          })
          .catch(() => this.setData({ phase: 'bind', msg: '网络异常，可直接用体检号查询' }));
      },
      fail: () => this.setData({ phase: 'bind', msg: '微信登录失败，可直接用体检号查询' })
    });
  },

  // 2. 绑定 / 校验并拿到令牌
  submit() {
    const { no, phone4, ticket } = this.data;
    if (!no) return this.setData({ msg: '请输入体检号' });
    if (!/^\d{4}$/.test(phone4)) return this.setData({ msg: '请输入手机号后 4 位数字' });

    const path = ticket ? '/c/wx/bind' : '/c/report/auth';
    const payload = ticket ? { ticket, no, phone4 } : { no, phone4 };
    api(this.base, path, 'POST', payload)
      .then((j) => {
        if (j.code !== '0') {
          this.setData({ msg: j.message || '验证失败' });
          return;
        }
        const d = j.data || {};
        app.globalData.token = d.token;
        app.globalData.no = d.no || no;
        this.setData({ ticket: '' });
        this.loadData(d.token);
      })
      .catch(() => this.setData({ msg: '网络异常，请稍后再试' }));
  },

  // 3. 报告摘要
  loadData(token) {
    api(this.base, '/c/report/data?token=' + encodeURIComponent(token))
      .then((j) => {
        if (j.code !== '0') {
          this.setData({ phase: 'bind', msg: j.message || '查询已超时，请重新验证' });
          return;
        }
        const d = j.data || {};
        this.setData({
          phase: 'result',
          person: d,
          items: d.items || [],
          conclusion: d.conclusion || d.conclusionTip || '报告尚未出具',
          reportReady: !!d.reportReady,
          reportStatusName: d.reportStatusName || ''
        });
      })
      .catch(() => this.setData({ phase: 'error', msg: '网络异常，请稍后再试' }));
  },

  // 4. 下载报告 PDF：先下载到临时文件再打开
  download() {
    if (!this.data.reportReady) return;
    const url = this.base + '/c/report/pdf?token=' + encodeURIComponent(app.globalData.token) + '&inline=false';
    wx.downloadFile({
      url,
      success: (res) => {
        if (res.statusCode !== 200) {
          wx.showToast({ title: '报告下载失败', icon: 'none' });
          return;
        }
        wx.openDocument({
          filePath: res.tempFilePath,
          fileType: 'pdf',
          showMenu: true,
          fail: () => wx.showToast({ title: '打开失败，请重试', icon: 'none' })
        });
      },
      fail: () => wx.showToast({ title: '网络异常', icon: 'none' })
    });
  },

  onNoInput(e) { this.setData({ no: e.detail.value, msg: '' }); },
  onPhoneInput(e) { this.setData({ phone4: e.detail.value, msg: '' }); },
  onBack() { this.setData({ phase: 'bind', phone4: '', person: null, items: [], conclusion: '' }); }
});
