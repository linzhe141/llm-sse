import { spawn } from 'child_process'
function main() {
  {
    const child = spawn('node', ['server.ts'])
    child.stdout.on('data', (data) => {
      console.log(`stdout: ${data}`)
    })
    child.stderr.on('data', (data) => {
      console.error(`stderr: ${data}`)
    })
  }
  {
    const child = spawn('npm', ['run', 'start'], {
      shell: true,
    })
    child.stdout.on('data', (data) => {
      console.log(`${data}`)
    })
    child.stderr.on('data', (data) => {
      console.error(`${data}`)
    })
  }
}
main()
