---
title: 'Linux 基础'
date: 2026-12-06
category: knowledge
tags: ['linux', 'shell', '基础']
summary: 'Linux 用的第一张地图：/etc、/var、/proc 这些目录各自装什么，以及导航、文件管理、日志、管道、权限、排查、打包这几组常用命令'
---

## Linux 目录结构
- /:根目录
- /home:用户文件，/home/weier 个人用户主目录 or 工作区
- /root:管理员账户root的主目录
- /bin:binary二进制缩写 包含Linux运行所必须的命令行程序(也有可能在/usr/bin)
- /sbin:s=system 系统管理员常用
- /etc:存放配置文件，大多数系统软件都在/etc里的某个位置有配置文件,Linux习惯把系统级的设置集中放在这里，可以简单理解成/etc是整个操作系统的设置文件夹
- /usr:Unix System Resources(Unix系统资源)/user 存放软件的地方，包含系统上安装的大部分软件，Linux系统的主要软件库
- /lib:共享代码，将公共功能放在共享库里
- /tmp:临时文件和数据，重启时自动清空
- /var:variable可变的，存放不断增长一直在变的文件，日志在/var/log
- /media:自动挂载的设备，u盘、DVD
- /mnt:手动挂载，磁盘、网络和其他存储设备
- /dev:Linux一切皆文件，硬件软件甚至终端都以文件形式存储在Linux，可以将硬件按照文件读写同一套方法读写
- /proc:并不存在硬盘，Linux的虚拟文件系统，包含正在进行的进程、cpu使用率、内存、系统配置等实时信息，监控工具需要系统信息时读这里
- /boot:包含启动Linux的关键文件

![alt text](/images/linux-basics/image.png)

## Linux 常用命令
1. 目录导航
- pwd:查看当前所在的完整路径
- ls:查看当前目录下有哪些文件，如果直接敲ls，以.开头的隐藏文件是看不到的(ls -la可以把包含隐藏文件内的权限大小隐藏时间全部列出)
- cd:切换目录后跟目录名，返回上一级目录cd ..，直接cd返回当前目录的家目录
2. 文件管理
- mkdir:新建文件夹(mkdir -p a/b/c一次性创建多级嵌套目录需要加-p参数，系统会自动创建)
- touch:新建空文件
- cp:复制文件 cp 单文件 目标路径 或者 cd -r 文件夹 目标路径
- mv:移动文件或者改名 mv 单文件 目标路径 或者 mv 原名字 新名字
- rm:删除文件 rm 单文件 或者 rm 文件夹(rm -rf跳过所有二次确认直接抹除整个文件夹不可逆)
3. 查看日志
- cat:直接查看几十行的小文件，内容一次性打印在屏幕上
- less:按页加载文件，按空格翻页，按q退出
- head:看前几行 head 看的行数 文件
- tail:看后几行 tail 看的行数 文件(tail -f持续监听文件末尾，有新内容写入，屏幕会实时刷新显示)
- grep:查找关键词 grep 关键词 文件名，筛选全部包含关键词的所有行
- find:全局搜索 find 起始路径 -name 文件 在指定目录下逐层扫描
4. 管道组合
- |:管道符，把前一个命令的输出结果直接作为后一个命令的输入数据(eg. $cat access.log | grep error | tail -n 10)
5. 权限管理
- chmod:r读取(4)w写入(2)x执行(1),提权
- sudo:管理员权限
6. 系统排查
- top:排查CPU或者内存占用，或者HTOP，q推出
- ps:ps aux|grep 进程名 确认后台服务是否运行
- kill:kill -9 UID 强制结束进程
- df:df -h 查看各个磁盘分区整体使用率
- du:du -sh 统计具体文件夹文件夹的大小
- ping:测试基础连通性
- curl:curl 网址/接口地址 拿到完整响应内容
- ss:ss -tulnp 查看哪个进程占用端口
7. 打包解压
- tar:打包并压缩 tar -czvf 解压 tar -xzvf create创建 extract提取
![alt text](/images/linux-basics/image-1.png)
