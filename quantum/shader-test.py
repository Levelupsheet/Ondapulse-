import ctypes as c,re,os
os.environ['EGL_PLATFORM']='surfaceless'
e=c.CDLL('libEGL.so.1');gl=c.CDLL('libGLESv2.so.2')
P=c.c_void_p;I=c.c_int
e.eglGetDisplay.restype=P
d=P(e.eglGetDisplay(0))
assert e.eglInitialize(d,None,None)
conf=P();n=I();assert e.eglChooseConfig(d,(I*5)(0x3033,1,0x3040,64,0x3038),c.byref(conf),1,c.byref(n)) and n.value
e.eglCreateContext.restype=P
ctx=P(e.eglCreateContext(d,conf,None,(I*3)(0x3098,3,0x3038)))
assert e.eglMakeCurrent(d,None,None,ctx)
gl.glGetString.restype=c.c_char_p
print(gl.glGetString(7937))
for v,f in re.findall(r'vertexShader:`([^`]+)`,fragmentShader:`([^`]+)`',open('src/art.js').read()):
 prog=gl.glCreateProgram()
 for kind,src in [(35633,'attribute vec3 position,normal;attribute vec2 uv;uniform mat4 projectionMatrix,modelViewMatrix;uniform mat3 normalMatrix;'+v),(35632,f)]:
  shader=gl.glCreateShader(kind);p=c.c_char_p(('precision highp float;'+src).encode())
  gl.glShaderSource(shader,1,c.byref(p),None);gl.glCompileShader(shader)
  log=c.create_string_buffer(2000);gl.glGetShaderInfoLog(shader,2000,None,log);print(log.value)
  gl.glGetShaderiv(shader,35713,c.byref(n));assert n.value;gl.glAttachShader(prog,shader)
 gl.glLinkProgram(prog);gl.glGetProgramiv(prog,35714,c.byref(n));assert n.value
 print('link ok')
